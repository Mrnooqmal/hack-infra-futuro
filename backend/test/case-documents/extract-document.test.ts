import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { CASE_DOCUMENT_CONTENT_TYPES } from '../../src/constants/case-documents';
import {
  DocumentExtractionError,
  extractDocument,
} from '../../src/services/case-documents/extract-document';

const FIXTURES = resolve(import.meta.dirname, 'fixtures');
const fixture = (name: string): Uint8Array => new Uint8Array(readFileSync(resolve(FIXTURES, name)));

type ReadScannedPdf = (bytes: Uint8Array) => Promise<string>;

const MAX_BYTES = 5_000_000;
const WATERMARK = 'DOCUMENTO FICTICIO PARA DEMOSTRACIÓN';

const deps = (readScannedPdf = vi.fn<ReadScannedPdf>(async () => '')) => ({
  maxBytes: MAX_BYTES,
  readScannedPdf,
});

const expectCipContent = (text: string): void => {
  expect(text).toContain(WATERMARK);
  expect(text).toContain('2223-21');
  expect(text).toMatch(/Zona V 7/);
  expect(text).toContain('1.734 hab/há');
  expect(text).toContain('[Director de Obras Municipales]');
};

describe('extractDocument', () => {
  it('extracts the text PDF with code and counts its pages', async () => {
    const readScannedPdf = vi.fn<ReadScannedPdf>(async () => '');
    const result = await extractDocument(
      { bytes: fixture('cip-ficticio.pdf'), contentType: CASE_DOCUMENT_CONTENT_TYPES.pdf },
      deps(readScannedPdf),
    );
    expect(result.extraction).toBe('text');
    expect(result.pages).toBe(2);
    expectCipContent(result.text);
    expect(readScannedPdf).not.toHaveBeenCalled();
  });

  it('extracts the Word document with code', async () => {
    const result = await extractDocument(
      { bytes: fixture('cip-ficticio.docx'), contentType: CASE_DOCUMENT_CONTENT_TYPES.docx },
      deps(),
    );
    expect(result).toMatchObject({ extraction: 'text', pages: null });
    expectCipContent(result.text);
  });

  it('sends the scanned PDF to the extraction model and cleans its answer', async () => {
    const bytes = fixture('cip-ficticio-escaneado.pdf');
    const readScannedPdf = vi.fn<ReadScannedPdf>(
      async () =>
        `${WATERMARK}\nRol de avalúo: 2223-21.\nSaluda a usted, Juan Pérez Soto, Director de Obras.\nRUT 11.111.111-1.`,
    );
    const result = await extractDocument(
      { bytes, contentType: CASE_DOCUMENT_CONTENT_TYPES.pdf },
      deps(readScannedPdf),
    );
    expect(result).toMatchObject({ extraction: 'ocr', pages: 2 });
    expect(readScannedPdf).toHaveBeenCalledOnce();
    expect(readScannedPdf.mock.calls[0]?.[0]).toEqual(bytes);
    expect(result.text).toContain('2223-21');
    expect(result.text).not.toContain('Juan Pérez');
    expect(result.text).not.toContain('11.111.111-1');
  });

  it('reads plain text and Markdown as they are', async () => {
    const bytes = new TextEncoder().encode('Oficio ficticio.\n\n\n\nZona V 7.');
    const result = await extractDocument(
      { bytes, contentType: CASE_DOCUMENT_CONTENT_TYPES.markdown },
      deps(),
    );
    expect(result).toEqual({
      text: 'Oficio ficticio.\n\nZona V 7.',
      extraction: 'text',
      pages: null,
    });
  });

  it('rejects a document over the size limit, an unsupported type and an empty text', async () => {
    const bytes = new TextEncoder().encode('texto');
    await expect(
      extractDocument({ bytes, contentType: 'text/plain' }, { ...deps(), maxBytes: 2 }),
    ).rejects.toMatchObject({ code: 'document_too_large' });
    await expect(
      extractDocument({ bytes, contentType: 'application/msword' }, deps()),
    ).rejects.toBeInstanceOf(DocumentExtractionError);
    await expect(
      extractDocument(
        { bytes: new TextEncoder().encode('  \n '), contentType: 'text/plain' },
        deps(),
      ),
    ).rejects.toMatchObject({ code: 'document_without_text' });
  });
});
