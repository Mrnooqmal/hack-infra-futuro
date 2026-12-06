import { describe, expect, it } from 'vitest';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { buildExtractor, s3Event } from './fixtures/extractor';

const changed = JSON.stringify({ type: 'documents_changed', settlement_id: SETTLEMENT_ID });

describe('documents_changed message', () => {
  it('refreshes the report of the settlement without processing any document', async () => {
    const extractor = buildExtractor();
    expect(await extractor.handler(s3Event(changed))).toEqual({ batchItemFailures: [] });
    expect(extractor.updateReport).toHaveBeenCalledExactlyOnceWith(SETTLEMENT_ID);
    expect(extractor.objects.readBytes).not.toHaveBeenCalled();
    expect(extractor.logLines.join('\n')).toContain('report_refreshed_after_documents_changed');
  });

  it('reports the record as failed when the refresh throws so the queue retries it', async () => {
    const extractor = buildExtractor({
      updateReport: async () => {
        throw new Error('sin conexion');
      },
    });
    expect(await extractor.handler(s3Event(changed))).toEqual({
      batchItemFailures: [{ itemIdentifier: 'mensaje-0' }],
    });
  });

  it.each([
    ['unknown type', { type: 'otro', settlement_id: SETTLEMENT_ID }],
    ['missing settlement', { type: 'documents_changed' }],
    ['empty settlement', { type: 'documents_changed', settlement_id: '' }],
  ])('ignores a message with %s', async (_name, body) => {
    const extractor = buildExtractor();
    expect(await extractor.handler(s3Event(JSON.stringify(body)))).toEqual({
      batchItemFailures: [],
    });
    expect(extractor.updateReport).not.toHaveBeenCalled();
  });
});
