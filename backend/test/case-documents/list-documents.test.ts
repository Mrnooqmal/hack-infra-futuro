import { describe, expect, it } from 'vitest';
import { checkContract } from '../../src/schemas/contracts';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { apiEvent, TRACE_ID } from '../reports/fixtures/events';
import {
  buildDocumentsApi,
  FILE_NAME,
  parsed,
  PENDING_EXPIRY_SECONDS,
  storedDocument,
} from './fixtures/api';

const listDocuments = (settlementId: string = SETTLEMENT_ID) =>
  apiEvent({
    routeKey: 'GET /api/case-files/{settlementId}/documents',
    pathParameters: { settlementId },
  });

describe('GET /api/case-files/{settlementId}/documents', () => {
  it('answers an empty list for a demo settlement without documents', async () => {
    const { status, body } = parsed(await buildDocumentsApi().handler(listDocuments()));
    expect(status).toBe(200);
    expect(body).toEqual({ settlement_id: SETTLEMENT_ID, documents: [] });
    expect(checkContract('case-document-list', body).valid).toBe(true);
  });

  it('answers the documents of the settlement ordered by creation and valid against the contract', async () => {
    const api = buildDocumentsApi();
    await api.documents.create(
      storedDocument({ document_id: 'segundo', created_at: '2026-12-06T11:58:00.000Z' }),
    );
    await api.documents.create(
      storedDocument({
        document_id: 'primero',
        status: 'ready',
        extraction: 'text',
        pages: 2,
        created_at: '2026-12-06T11:50:00.000Z',
      }),
    );
    await api.documents.create(storedDocument({ document_id: 'ajeno', settlement_id: 'otro' }));
    const { status, body } = parsed(await api.handler(listDocuments()));
    expect(status).toBe(200);
    expect(checkContract('case-document-list', body).valid).toBe(true);
    const documents = body.documents as Array<Record<string, unknown>>;
    expect(documents.map((document) => document.document_id)).toEqual(['primero', 'segundo']);
    expect(documents[0]).toMatchObject({ status: 'ready', file_name: FILE_NAME });
  });

  it('presents an expired pending upload as failed with upload_expired without writing it', async () => {
    const api = buildDocumentsApi();
    const createdAt = new Date(api.clock.now.getTime() - (PENDING_EXPIRY_SECONDS + 1) * 1000);
    const original = storedDocument({ created_at: createdAt.toISOString() });
    await api.documents.create(original);
    const { body } = parsed(await api.handler(listDocuments()));
    const [document] = body.documents as Array<Record<string, unknown>>;
    expect(document).toMatchObject({
      status: 'failed',
      error: { code: 'upload_expired', trace_id: TRACE_ID },
    });
    expect(checkContract('case-document-list', body).valid).toBe(true);
    expect(api.documents.items.get(`${SETTLEMENT_ID}/${original.document_id}`)?.status).toBe(
      'pending_upload',
    );
  });

  it('keeps a recent pending upload as pending_upload', async () => {
    const api = buildDocumentsApi();
    const createdAt = new Date(api.clock.now.getTime() - (PENDING_EXPIRY_SECONDS - 5) * 1000);
    await api.documents.create(storedDocument({ created_at: createdAt.toISOString() }));
    const { body } = parsed(await api.handler(listDocuments()));
    expect((body.documents as Array<Record<string, unknown>>)[0]).toMatchObject({
      status: 'pending_upload',
    });
  });

  it('does not turn processing or ready documents into expired ones', async () => {
    const api = buildDocumentsApi();
    const old = '2026-12-01T00:00:00.000Z';
    await api.documents.create(
      storedDocument({ document_id: 'a', status: 'processing', created_at: old }),
    );
    await api.documents.create(
      storedDocument({ document_id: 'b', status: 'ready', created_at: old }),
    );
    const { body } = parsed(await api.handler(listDocuments()));
    const statuses = (body.documents as Array<{ status: string }>).map(
      (document) => document.status,
    );
    expect(statuses).toEqual(['processing', 'ready']);
  });

  it('answers 404 with the contract error for a settlement outside the demo', async () => {
    const { status, body } = parsed(
      await buildDocumentsApi().handler(listDocuments('otro-campamento')),
    );
    expect(status).toBe(404);
    expect(body).toMatchObject({ code: 'case_not_found', trace_id: TRACE_ID });
    expect(checkContract('api-error', body).valid).toBe(true);
  });

  it('answers 400 for an invalid settlement id', async () => {
    const { status, body } = parsed(
      await buildDocumentsApi().handler(listDocuments('id con espacios')),
    );
    expect(status).toBe(400);
    expect(body).toMatchObject({ code: 'invalid_resource_id' });
  });
});
