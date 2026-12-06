import { describe, expect, it } from 'vitest';
import { apiEvent, TRACE_ID } from '../reports/fixtures/events';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { FIXED_NOW } from '../reports/fixtures/api';
import {
  buildDocumentsApi,
  FILE_NAME,
  MAX_PER_SETTLEMENT,
  parsed,
  PDF_TYPE,
  PENDING_EXPIRY_SECONDS,
  storedDocument,
} from './fixtures/api';

const body = (replaces?: string) => ({
  file_name: FILE_NAME,
  content_type: PDF_TYPE,
  size_bytes: 2048,
  ...(replaces ? { replaces_document_id: replaces } : {}),
});

const post = (payload: unknown) =>
  apiEvent({
    routeKey: 'POST /api/case-files/{settlementId}/documents',
    pathParameters: { settlementId: SETTLEMENT_ID },
    body: payload,
  });

const seeded = async (overrides: Parameters<typeof storedDocument>[0] = {}) => {
  const api = buildDocumentsApi({ ids: ['nueva'] });
  await api.documents.create(
    storedDocument({ document_id: 'previa', status: 'ready', ...overrides }),
  );
  return api;
};

describe('POST documents with replaces_document_id', () => {
  it('registers the next version of the same series and leaves the previous one current', async () => {
    const api = await seeded({ version: 2, series_id: 'serie' });
    const { status } = parsed(await api.handler(post(body('previa'))));
    expect(status).toBe(201);
    expect(api.documents.items.get(`${SETTLEMENT_ID}/nueva`)).toMatchObject({
      series_id: 'serie',
      version: 3,
      replaces_document_id: 'previa',
      status: 'pending_upload',
    });
    expect(api.documents.items.get(`${SETTLEMENT_ID}/previa`)?.retired_at).toBeUndefined();
  });

  it('answers 404 document_not_found when the target does not exist in the settlement', async () => {
    const api = buildDocumentsApi({ ids: ['nueva'] });
    const result = parsed(await api.handler(post(body('inexistente'))));
    expect(result.status).toBe(404);
    expect(result.body).toMatchObject({ code: 'document_not_found', trace_id: TRACE_ID });
    expect(api.documents.items.size).toBe(0);
  });

  it('answers 409 document_not_replaceable when the target is retired', async () => {
    const api = await seeded({ retired_at: FIXED_NOW.toISOString(), retired_reason: 'removed' });
    const result = parsed(await api.handler(post(body('previa'))));
    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({ code: 'document_not_replaceable' });
  });

  it('answers 409 replacement_in_progress while a newer version is live', async () => {
    const api = await seeded();
    await api.documents.create(
      storedDocument({
        document_id: 'en-curso',
        replaces_document_id: 'previa',
        status: 'processing',
        created_at: FIXED_NOW.toISOString(),
      }),
    );
    const result = parsed(await api.handler(post(body('previa'))));
    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({ code: 'replacement_in_progress' });
  });

  it('allows another attempt when the earlier replacement failed or expired', async () => {
    const api = await seeded();
    const expiredAt = new Date(FIXED_NOW.getTime() - (PENDING_EXPIRY_SECONDS + 1) * 1000);
    await api.documents.create(
      storedDocument({ document_id: 'fallida', replaces_document_id: 'previa', status: 'failed' }),
    );
    await api.documents.create(
      storedDocument({
        document_id: 'vencida',
        replaces_document_id: 'previa',
        created_at: expiredAt.toISOString(),
      }),
    );
    expect(parsed(await api.handler(post(body('previa')))).status).toBe(201);
  });

  it('does not count the replaced document against the limit', async () => {
    const api = buildDocumentsApi({ ids: ['nueva'] });
    for (let index = 0; index < MAX_PER_SETTLEMENT; index += 1) {
      await api.documents.create(storedDocument({ document_id: `doc${index}`, status: 'ready' }));
    }
    expect(parsed(await api.handler(post(body()))).status).toBe(409);
    expect(parsed(await api.handler(post(body('doc0')))).status).toBe(201);
  });

  it('rejects an id with forbidden characters', async () => {
    const api = buildDocumentsApi();
    expect(parsed(await api.handler(post(body('con espacios')))).status).toBe(400);
  });
});
