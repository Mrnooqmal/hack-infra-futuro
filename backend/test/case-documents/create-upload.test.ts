import { describe, expect, it } from 'vitest';
import { checkContract } from '../../src/schemas/contracts';
import { apiEvent, TRACE_ID } from '../reports/fixtures/events';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { FIXED_NOW } from '../reports/fixtures/api';
import {
  BUCKET,
  buildDocumentsApi,
  DOCUMENTS_PREFIX,
  FILE_NAME,
  KMS_KEY_ARN,
  MAX_BYTES,
  MAX_PER_SETTLEMENT,
  parsed,
  PDF_TYPE,
  PENDING_EXPIRY_SECONDS,
  storedDocument,
  URL_TTL_SECONDS,
} from './fixtures/api';

const VALID_BODY = { file_name: FILE_NAME, content_type: PDF_TYPE, size_bytes: 2048 };

const postDocument = (body: unknown, settlementId: string = SETTLEMENT_ID) =>
  apiEvent({
    routeKey: 'POST /api/case-files/{settlementId}/documents',
    pathParameters: { settlementId },
    body,
  });

describe('POST /api/case-files/{settlementId}/documents validation', () => {
  it.each([
    ['content type outside the allowed list', { ...VALID_BODY, content_type: 'image/png' }],
    ['legacy doc format', { ...VALID_BODY, content_type: 'application/msword' }],
    ['zero size', { ...VALID_BODY, size_bytes: 0 }],
    ['fractional size', { ...VALID_BODY, size_bytes: 10.5 }],
    ['missing file name', { content_type: PDF_TYPE, size_bytes: 10 }],
    ['empty file name', { ...VALID_BODY, file_name: '' }],
    ['too long file name', { ...VALID_BODY, file_name: 'a'.repeat(201) }],
    ['unknown field', { ...VALID_BODY, extra: true }],
    ['not an object', 'texto'],
  ])('answers 400 invalid_request for %s', async (_name, body) => {
    const api = buildDocumentsApi();
    const { status, body: error } = parsed(await api.handler(postDocument(body)));
    expect(status).toBe(400);
    expect(error).toMatchObject({ code: 'invalid_request', trace_id: TRACE_ID });
    expect(api.documents.items.size).toBe(0);
  });

  it('answers 400 for a body that is not JSON', async () => {
    const api = buildDocumentsApi();
    const result = await api.handler(
      apiEvent({
        routeKey: 'POST /api/case-files/{settlementId}/documents',
        pathParameters: { settlementId: SETTLEMENT_ID },
        rawBody: '{no es json',
      }),
    );
    expect(parsed(result).status).toBe(400);
  });

  it('answers 400 invalid_resource_id for an id with forbidden characters', async () => {
    const api = buildDocumentsApi();
    const { status, body } = parsed(await api.handler(postDocument(VALID_BODY, 'id con espacios')));
    expect(status).toBe(400);
    expect(body).toMatchObject({ code: 'invalid_resource_id' });
  });

  it('answers 400 document_too_large with the maximum in megabytes from the configuration', async () => {
    const api = buildDocumentsApi();
    const { status, body } = parsed(
      await api.handler(postDocument({ ...VALID_BODY, size_bytes: MAX_BYTES + 1 })),
    );
    expect(status).toBe(400);
    expect(body).toEqual({
      code: 'document_too_large',
      message: 'El archivo supera el tamaño máximo de 10 MB.',
      trace_id: TRACE_ID,
    });
    expect(checkContract('api-error', body).valid).toBe(true);
  });

  it('accepts a file of exactly the maximum size', async () => {
    const api = buildDocumentsApi();
    const { status } = parsed(
      await api.handler(postDocument({ ...VALID_BODY, size_bytes: MAX_BYTES })),
    );
    expect(status).toBe(201);
  });

  it('answers 403 document_not_allowed for a settlement outside the demo', async () => {
    const api = buildDocumentsApi();
    const { status, body } = parsed(await api.handler(postDocument(VALID_BODY, 'otro-campamento')));
    expect(status).toBe(403);
    expect(body).toMatchObject({ code: 'document_not_allowed', trace_id: TRACE_ID });
    expect(checkContract('api-error', body).valid).toBe(true);
    expect(api.documents.items.size).toBe(0);
  });

  it('answers 400 before 403 when the body is invalid and the settlement is not allowed', async () => {
    const api = buildDocumentsApi();
    const { status, body } = parsed(
      await api.handler(postDocument({ ...VALID_BODY, size_bytes: 0 }, 'otro-campamento')),
    );
    expect(status).toBe(400);
    expect(body).toMatchObject({ code: 'invalid_request' });
  });

  it('answers 409 document_limit_reached once the settlement has the maximum', async () => {
    const api = buildDocumentsApi();
    for (let index = 0; index < MAX_PER_SETTLEMENT; index += 1) {
      expect(parsed(await api.handler(postDocument(VALID_BODY))).status).toBe(201);
    }
    const { status, body } = parsed(await api.handler(postDocument(VALID_BODY)));
    expect(status).toBe(409);
    expect(body).toMatchObject({ code: 'document_limit_reached', trace_id: TRACE_ID });
    expect(api.documents.items.size).toBe(MAX_PER_SETTLEMENT);
  });

  it('does not count failed or expired pending documents against the limit', async () => {
    const api = buildDocumentsApi();
    const expiredAt = new Date(api.clock.now.getTime() - (PENDING_EXPIRY_SECONDS + 1) * 1000);
    for (let index = 0; index < MAX_PER_SETTLEMENT; index += 1) {
      const abandoned = index % 2 === 0;
      await api.documents.create(
        storedDocument({
          document_id: `abandonado${index}`,
          status: abandoned ? 'pending_upload' : 'failed',
          created_at: abandoned ? expiredAt.toISOString() : '2026-12-06T11:55:00.000Z',
        }),
      );
    }
    expect(parsed(await api.handler(postDocument(VALID_BODY))).status).toBe(201);
  });

  it('counts recent pending and ready documents against the limit', async () => {
    const api = buildDocumentsApi();
    for (let index = 0; index < MAX_PER_SETTLEMENT; index += 1) {
      await api.documents.create(
        storedDocument({
          document_id: `vigente${index}`,
          status: index % 2 === 0 ? 'ready' : 'pending_upload',
        }),
      );
    }
    expect(parsed(await api.handler(postDocument(VALID_BODY))).status).toBe(409);
  });

  it('counts the documents of each settlement separately', async () => {
    const api = buildDocumentsApi({ allowed: [SETTLEMENT_ID, 'otro-campamento'] });
    for (let index = 0; index < MAX_PER_SETTLEMENT; index += 1) {
      await api.handler(postDocument(VALID_BODY));
    }
    expect(parsed(await api.handler(postDocument(VALID_BODY, 'otro-campamento'))).status).toBe(201);
  });
});

describe('POST /api/case-files/{settlementId}/documents ticket', () => {
  const create = async () => {
    const api = buildDocumentsApi({ ids: ['abcdef0123456789'] });
    const result = parsed(await api.handler(postDocument(VALID_BODY)));
    return { api, ...result };
  };

  it('answers 201 with a ticket that follows the contract', async () => {
    const { status, body } = await create();
    expect(status).toBe(201);
    expect(checkContract('document-upload-ticket', body).valid).toBe(true);
    expect(body.document_id).toBe('abcdef0123456789');
  });

  it('registers the document as pending_upload with the dates, name and source', async () => {
    const { api } = await create();
    const stored = api.documents.items.get(`${SETTLEMENT_ID}/abcdef0123456789`);
    expect(stored).toEqual({
      document_id: 'abcdef0123456789',
      series_id: 'abcdef0123456789',
      version: 1,
      replaces_document_id: null,
      settlement_id: SETTLEMENT_ID,
      file_name: FILE_NAME,
      content_type: PDF_TYPE,
      size_bytes: 2048,
      status: 'pending_upload',
      source_id: `uploaded_document:${SETTLEMENT_ID}-abcdef0123456789`,
      created_at: FIXED_NOW.toISOString(),
      updated_at: FIXED_NOW.toISOString(),
    });
    expect(checkContract('case-document', stored).valid).toBe(true);
  });

  it('sets the expiry from the configured time to live', async () => {
    const { body } = await create();
    expect(body.expires_at).toBe(
      new Date(FIXED_NOW.getTime() + URL_TTL_SECONDS * 1000).toISOString(),
    );
  });

  it('returns exactly the headers the PUT must send', async () => {
    const { body } = await create();
    expect(body.upload_headers).toEqual({
      'content-type': PDF_TYPE,
      'x-amz-server-side-encryption': 'aws:kms',
      'x-amz-server-side-encryption-aws-kms-key-id': KMS_KEY_ARN,
    });
  });

  it('signs a PUT to the original object under the case documents prefix', async () => {
    const { body } = await create();
    const url = new URL(body.upload_url as string);
    expect(url.hostname).toContain(BUCKET);
    expect(decodeURIComponent(url.pathname)).toContain(
      `${DOCUMENTS_PREFIX}${SETTLEMENT_ID}/abcdef0123456789/original`,
    );
    expect(url.searchParams.get('X-Amz-Expires')).toBe(String(URL_TTL_SECONDS));
  });

  it('signs content type, content length and encryption so S3 rejects any other upload', async () => {
    const { body } = await create();
    const signed = new URL(body.upload_url as string).searchParams.get('X-Amz-SignedHeaders');
    expect(signed?.split(';')).toEqual(
      expect.arrayContaining([
        'content-length',
        'content-type',
        'host',
        'x-amz-server-side-encryption',
        'x-amz-server-side-encryption-aws-kms-key-id',
      ]),
    );
  });

  it('never writes the file name to the logs', async () => {
    const { api } = await create();
    expect(api.logLines.length).toBeGreaterThan(0);
    api.logLines.forEach((line) => expect(line).not.toContain(FILE_NAME));
    expect(api.logLines.join('\n')).toContain('document_upload_created');
  });

  it('does not log the file name when the request is rejected', async () => {
    const api = buildDocumentsApi({ allowed: [] });
    await api.handler(postDocument(VALID_BODY));
    api.logLines.forEach((line) => expect(line).not.toContain(FILE_NAME));
  });

  it('does not count documents of another settlement as the limit', async () => {
    const api = buildDocumentsApi({ allowed: [SETTLEMENT_ID, 'otro-campamento'] });
    await api.documents.create(storedDocument({ settlement_id: 'otro-campamento' }));
    expect(parsed(await api.handler(postDocument(VALID_BODY))).status).toBe(201);
  });
});
