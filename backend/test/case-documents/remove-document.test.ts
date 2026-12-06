import { describe, expect, it } from 'vitest';
import { checkContract } from '../../src/schemas/contracts';
import { apiEvent, TRACE_ID } from '../reports/fixtures/events';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { FIXED_NOW } from '../reports/fixtures/api';
import { buildDocumentsApi, parsed, PENDING_EXPIRY_SECONDS, storedDocument } from './fixtures/api';

const remove = (documentId: string, settlementId: string = SETTLEMENT_ID) =>
  apiEvent({
    routeKey: 'DELETE /api/case-files/{settlementId}/documents/{documentId}',
    pathParameters: { settlementId, documentId },
  });

const versions = (documentId: string) =>
  apiEvent({
    routeKey: 'GET /api/case-files/{settlementId}/documents/{documentId}/versions',
    pathParameters: { settlementId: SETTLEMENT_ID, documentId },
  });

describe('DELETE /api/case-files/{settlementId}/documents/{documentId}', () => {
  it('retires the document, answers it and tells the queue the documents changed', async () => {
    const api = buildDocumentsApi();
    await api.documents.create(storedDocument({ document_id: 'doc', status: 'ready' }));
    const { status, body } = parsed(await api.handler(remove('doc')));
    expect(status).toBe(200);
    expect(body).toMatchObject({
      document_id: 'doc',
      retired_at: FIXED_NOW.toISOString(),
      retired_reason: 'removed',
    });
    expect(checkContract('case-document', body).valid).toBe(true);
    expect(api.changes).toEqual([{ type: 'documents_changed', settlement_id: SETTLEMENT_ID }]);
  });

  it('is idempotent: removing again answers the same document and repeats the safe refresh notice', async () => {
    const api = buildDocumentsApi();
    await api.documents.create(storedDocument({ document_id: 'doc', status: 'ready' }));
    const first = parsed(await api.handler(remove('doc')));
    api.clock.now = new Date(FIXED_NOW.getTime() + 60_000);
    const second = parsed(await api.handler(remove('doc')));
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(api.changes).toHaveLength(2);
  });

  it('notifies on a retry after the queue failed, so the report is not left stale', async () => {
    const api = buildDocumentsApi();
    await api.documents.create(storedDocument({ document_id: 'doc', status: 'ready' }));
    api.queue.failures = 1;
    expect(parsed(await api.handler(remove('doc'))).status).toBe(500);
    expect(api.changes).toEqual([]);
    const retry = parsed(await api.handler(remove('doc')));
    expect(retry.status).toBe(200);
    expect(retry.body).toMatchObject({ retired_reason: 'removed' });
    expect(api.changes).toEqual([{ type: 'documents_changed', settlement_id: SETTLEMENT_ID }]);
  });

  it('answers 404 document_not_found for an unknown document', async () => {
    const api = buildDocumentsApi();
    const { status, body } = parsed(await api.handler(remove('nada')));
    expect(status).toBe(404);
    expect(body).toMatchObject({ code: 'document_not_found', trace_id: TRACE_ID });
    expect(api.changes).toEqual([]);
  });

  it('answers 409 document_already_replaced for a replaced version', async () => {
    const api = buildDocumentsApi();
    await api.documents.create(
      storedDocument({
        document_id: 'doc',
        retired_at: FIXED_NOW.toISOString(),
        retired_reason: 'replaced',
        replaced_by: 'nueva',
      }),
    );
    const { status, body } = parsed(await api.handler(remove('doc')));
    expect(status).toBe(409);
    expect(body).toMatchObject({ code: 'document_already_replaced' });
    expect(api.changes).toEqual([]);
  });

  it('answers case_not_found outside the demo settlements and invalid ids with 400', async () => {
    const api = buildDocumentsApi();
    expect(parsed(await api.handler(remove('doc', 'otro-campamento'))).body).toMatchObject({
      code: 'case_not_found',
    });
    expect(parsed(await api.handler(remove('con espacios'))).status).toBe(400);
  });
});

describe('GET /api/case-files/{settlementId}/documents/{documentId}/versions', () => {
  const seedSeries = async () => {
    const api = buildDocumentsApi();
    await api.documents.create(
      storedDocument({
        document_id: 'v2',
        series_id: 'v1',
        version: 2,
        replaces_document_id: 'v1',
        status: 'ready',
      }),
    );
    await api.documents.create(
      storedDocument({
        document_id: 'v1',
        status: 'ready',
        retired_at: FIXED_NOW.toISOString(),
        retired_reason: 'replaced',
        replaced_by: 'v2',
      }),
    );
    await api.documents.create(storedDocument({ document_id: 'otra' }));
    return api;
  };

  it('lists every version of the series ordered by version, retired ones included', async () => {
    const api = await seedSeries();
    const { status, body } = parsed(await api.handler(versions('v2')));
    expect(status).toBe(200);
    expect(checkContract('case-document-list', body).valid).toBe(true);
    const documents = body.documents as Array<Record<string, unknown>>;
    expect(documents.map((document) => document.document_id)).toEqual(['v1', 'v2']);
    expect(documents[0]).toMatchObject({ retired_reason: 'replaced', replaced_by: 'v2' });
  });

  it('gives the same series from any of its versions', async () => {
    const api = await seedSeries();
    const fromFirst = parsed(await api.handler(versions('v1')));
    const fromSecond = parsed(await api.handler(versions('v2')));
    expect(fromFirst.body).toEqual(fromSecond.body);
  });

  it('presents an expired upload as failed', async () => {
    const api = buildDocumentsApi();
    await api.documents.create(
      storedDocument({
        document_id: 'vencido',
        created_at: new Date(
          FIXED_NOW.getTime() - (PENDING_EXPIRY_SECONDS + 1) * 1000,
        ).toISOString(),
      }),
    );
    const { body } = parsed(await api.handler(versions('vencido')));
    const [document] = body.documents as Array<Record<string, unknown>>;
    expect(document).toMatchObject({ status: 'failed', error: { code: 'upload_expired' } });
  });

  it('answers 404 for an unknown document and leaves the plain list with current ones only', async () => {
    const api = await seedSeries();
    expect(parsed(await api.handler(versions('nada'))).status).toBe(404);
    const list = parsed(
      await api.handler(
        apiEvent({
          routeKey: 'GET /api/case-files/{settlementId}/documents',
          pathParameters: { settlementId: SETTLEMENT_ID },
        }),
      ),
    );
    const ids = (list.body.documents as Array<Record<string, unknown>>).map((d) => d.document_id);
    expect(ids.sort()).toEqual(['otra', 'v2']);
  });
});
