import { describe, expect, it, vi } from 'vitest';
import type { ExtractorDeps } from '../../src/handlers/document-extractor-handler';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { procedureTemplates } from '../../pipeline/src/sources/procedure-templates.ts';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { CIP_LAND } from './fixtures/cip-land';
import {
  buildExtractor,
  DOCUMENT_ID,
  fixtureBytes,
  ORIGINAL_KEY,
  s3Body,
  s3Event,
} from './fixtures/extractor';

const PDF = 'application/pdf';

const run = (extractor: ReturnType<typeof buildExtractor>, receives = 1) =>
  extractor.handler(s3Event(s3Body(ORIGINAL_KEY), receives));

const cipExtractor = (updateReport?: ExtractorDeps['updateReport']) =>
  buildExtractor({
    contentType: PDF,
    original: fixtureBytes('cip-ficticio.pdf'),
    land: CIP_LAND,
    updateReport,
  });

describe('report refresh after a document is reviewed', () => {
  it('refreshes the report of the settlement once the document is ready', async () => {
    const extractor = cipExtractor();
    expect(await run(extractor)).toEqual({ batchItemFailures: [] });
    expect(extractor.updateReport).toHaveBeenCalledExactlyOnceWith(SETTLEMENT_ID);
    expect(extractor.logLines.join('\n')).toContain('report_refreshed_after_document');
  });

  it('does not refresh the report when the extraction fails for good', async () => {
    const extractor = buildExtractor({ original: new Uint8Array(), contentType: PDF });
    await run(extractor);
    expect(extractor.updateReport).not.toHaveBeenCalled();
  });

  it('does not refresh the report for an event without a record', async () => {
    const extractor = buildExtractor({ seedDocument: false });
    await run(extractor);
    expect(extractor.updateReport).not.toHaveBeenCalled();
  });

  it('retries the message when the refresh fails and refreshes again on the redelivery', async () => {
    const updateReport = vi
      .fn<ExtractorDeps['updateReport']>()
      .mockRejectedValueOnce(new Error('write conflict'))
      .mockResolvedValue({ outcome: 'unchanged', reportId: 'report-1' });
    const extractor = cipExtractor(updateReport);
    expect(await run(extractor)).toEqual({ batchItemFailures: [{ itemIdentifier: 'mensaje-0' }] });
    expect(await run(extractor, 2)).toEqual({ batchItemFailures: [] });
    expect(updateReport).toHaveBeenCalledTimes(2);
    expect(extractor.documents.items.get(`${SETTLEMENT_ID}/${DOCUMENT_ID}`)?.status).toBe('ready');
  });
});

describe('link between checklists and route steps', () => {
  const knownSteps = new Set(Object.keys(procedureTemplates.steps));

  it.each(Object.entries(loadDocumentChecklists()))(
    'points the %s checklist only at steps that exist in the route templates',
    (_id, checklist) => {
      expect(checklist.step_keys.length).toBeGreaterThan(0);
      checklist.step_keys.forEach((key) => expect(knownSteps.has(key)).toBe(true));
    },
  );
});
