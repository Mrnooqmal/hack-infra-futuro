import { describe, expect, it, vi } from 'vitest';
import { EXTRACTION_ERROR_CODES, MAX_PDF_PAGES } from '../../src/constants/case-documents';
import { EXTRACTION_ERROR_MESSAGES } from '../../src/constants/case-document-messages';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { buildExtractor, DOCUMENT_ID, ORIGINAL_KEY, s3Body, s3Event } from './fixtures/extractor';

vi.mock('unpdf', () => ({
  getDocumentProxy: async () => ({}),
  extractText: async () => ({ totalPages: 31, text: [] }),
}));

describe('document extractor with a long PDF', () => {
  it('fails without retrying and without calling the reader', async () => {
    expect(MAX_PDF_PAGES).toBeLessThan(31);
    const readScannedPdf = vi.fn(async () => '');
    const extractor = buildExtractor({
      contentType: 'application/pdf',
      original: 'contenido de prueba',
      readScannedPdf,
    });
    const result = await extractor.handler(s3Event(s3Body(ORIGINAL_KEY)));
    expect(result).toEqual({ batchItemFailures: [] });
    expect(extractor.documents.items.get(`${SETTLEMENT_ID}/${DOCUMENT_ID}`)).toMatchObject({
      status: 'failed',
      error: {
        code: EXTRACTION_ERROR_CODES.tooManyPages,
        message: EXTRACTION_ERROR_MESSAGES[EXTRACTION_ERROR_CODES.tooManyPages],
      },
    });
    expect(readScannedPdf).not.toHaveBeenCalled();
  });
});
