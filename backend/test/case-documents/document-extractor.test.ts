import { describe, expect, it, vi } from 'vitest';
import {
  EXTRACTION_ERROR_CODES,
  GENERIC_EXTRACTION_ERROR_CODE,
} from '../../src/constants/case-documents';
import {
  EXTRACTION_ERROR_MESSAGES,
  GENERIC_EXTRACTION_ERROR,
} from '../../src/constants/case-document-messages';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { BUCKET, DOCUMENTS_PREFIX, FILE_NAME } from './fixtures/api';
import {
  buildExtractor,
  CLEAN_KEY,
  DOCUMENT_ID,
  fixtureBytes,
  MAX_RECEIVES,
  NOW,
  ORIGINAL_KEY,
  s3Body,
  s3Event,
} from './fixtures/extractor';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PDF = 'application/pdf';
const WATERMARK = 'DOCUMENTO FICTICIO PARA DEMOSTRACIÓN';

const stored = (extractor: ReturnType<typeof buildExtractor>) =>
  extractor.documents.items.get(`${SETTLEMENT_ID}/${DOCUMENT_ID}`);

const run = (extractor: ReturnType<typeof buildExtractor>, receives = 1, key = ORIGINAL_KEY) =>
  extractor.handler(s3Event(s3Body(key), receives));

describe('document extractor event parsing', () => {
  it('decodes a URL-encoded key before locating the document', async () => {
    const extractor = buildExtractor();
    const encoded = ORIGINAL_KEY.replaceAll('/', '%2F');
    const result = await run(extractor, 1, encoded);
    expect(result).toEqual({ batchItemFailures: [] });
    expect(stored(extractor)?.status).toBe('ready');
  });

  it('ignores the S3 test event without touching anything', async () => {
    const extractor = buildExtractor();
    const body = JSON.stringify({ Service: 'Amazon S3', Event: 's3:TestEvent', Bucket: BUCKET });
    expect(await extractor.handler(s3Event(body))).toEqual({ batchItemFailures: [] });
    expect(stored(extractor)?.status).toBe('pending_upload');
  });

  it.each([
    ['another prefix', `otro/${SETTLEMENT_ID}/${DOCUMENT_ID}/original`],
    ['the clean text', CLEAN_KEY],
    ['an extra segment', `${DOCUMENTS_PREFIX}${SETTLEMENT_ID}/${DOCUMENT_ID}/extra/original`],
    ['an invalid document id', `${DOCUMENTS_PREFIX}${SETTLEMENT_ID}/Doc Id/original`],
  ])('ignores a key with %s', async (_name, key) => {
    const extractor = buildExtractor();
    expect(await run(extractor, 1, key)).toEqual({ batchItemFailures: [] });
    expect(stored(extractor)?.status).toBe('pending_upload');
  });

  it('ignores events from another bucket and non-creation events', async () => {
    const extractor = buildExtractor();
    await extractor.handler(s3Event(s3Body(ORIGINAL_KEY, 'otro-bucket')));
    await extractor.handler(s3Event(s3Body(ORIGINAL_KEY, BUCKET, 'ObjectRemoved:Delete')));
    await extractor.handler(s3Event('no es json'));
    expect(stored(extractor)?.status).toBe('pending_upload');
  });

  it('discards the event when the document is not registered', async () => {
    const extractor = buildExtractor({ seedDocument: false });
    expect(await run(extractor)).toEqual({ batchItemFailures: [] });
    expect(extractor.objects.files.has(CLEAN_KEY)).toBe(false);
  });
});

describe('document extractor idempotency', () => {
  it.each(['ready', 'failed'] as const)(
    'does nothing when the document is already %s',
    async (status) => {
      const extractor = buildExtractor({ status });
      await run(extractor);
      expect(stored(extractor)?.status).toBe(status);
      expect(extractor.objects.readBytes).not.toHaveBeenCalled();
      expect(extractor.objects.files.has(CLEAN_KEY)).toBe(false);
    },
  );

  it('resumes a document left in processing by an earlier attempt', async () => {
    const extractor = buildExtractor({ status: 'processing' });
    await run(extractor);
    expect(stored(extractor)?.status).toBe('ready');
  });
});

describe('document extractor success', () => {
  it('stores the plain text next to the original and marks the document ready', async () => {
    const extractor = buildExtractor({ original: 'Certificado de prueba.\n\n\n\nFin.' });
    await run(extractor);
    expect(extractor.objects.files.get(CLEAN_KEY)).toBe('Certificado de prueba.\n\nFin.');
    expect(stored(extractor)).toMatchObject({
      status: 'ready',
      extraction: 'text',
      pages: null,
      updated_at: NOW.toISOString(),
      file_name: FILE_NAME,
      size_bytes: 2048,
    });
    expect(stored(extractor)?.error).toBeUndefined();
  });

  it('reads Markdown as text', async () => {
    const extractor = buildExtractor({
      contentType: 'text/markdown',
      original: '# Título\n\nCuerpo del informe.',
    });
    await run(extractor);
    expect(extractor.objects.files.get(CLEAN_KEY)).toContain('# Título');
    expect(stored(extractor)?.extraction).toBe('text');
  });

  it('reads a Word document', async () => {
    const extractor = buildExtractor({
      contentType: DOCX,
      original: fixtureBytes('cip-ficticio.docx'),
    });
    await run(extractor);
    expect(String(extractor.objects.files.get(CLEAN_KEY))).toContain(WATERMARK);
    expect(stored(extractor)).toMatchObject({ status: 'ready', extraction: 'text', pages: null });
  });

  it('reads a text PDF with code and counts its pages', async () => {
    const readScannedPdf = vi.fn(async () => '');
    const extractor = buildExtractor({
      contentType: PDF,
      original: fixtureBytes('cip-ficticio.pdf'),
      readScannedPdf,
    });
    await run(extractor);
    expect(String(extractor.objects.files.get(CLEAN_KEY))).toContain('2223-21');
    expect(stored(extractor)).toMatchObject({ status: 'ready', extraction: 'text', pages: 2 });
    expect(readScannedPdf).not.toHaveBeenCalled();
  });

  it('sends a scanned PDF to the reader double and stores its cleaned answer', async () => {
    const readScannedPdf = vi.fn(async () => `${WATERMARK}\nRol de avalúo: 2223-21.`);
    const extractor = buildExtractor({
      contentType: PDF,
      original: fixtureBytes('cip-ficticio-escaneado.pdf'),
      readScannedPdf,
    });
    await run(extractor);
    expect(readScannedPdf).toHaveBeenCalledTimes(1);
    expect(String(extractor.objects.files.get(CLEAN_KEY))).toContain('2223-21');
    expect(stored(extractor)).toMatchObject({ status: 'ready', extraction: 'ocr' });
  });
});

describe('document extractor permanent failures', () => {
  const failed = (extractor: ReturnType<typeof buildExtractor>, code: string, message: string) =>
    expect(stored(extractor)).toMatchObject({
      status: 'failed',
      error: { code, message, trace_id: 'mensaje-0' },
    });

  it('fails an oversized object without reading its body', async () => {
    const extractor = buildExtractor({ maxBytes: 10, original: 'x'.repeat(50) });
    expect(await run(extractor)).toEqual({ batchItemFailures: [] });
    expect(extractor.objects.readBytes).not.toHaveBeenCalled();
    failed(
      extractor,
      EXTRACTION_ERROR_CODES.tooLarge,
      EXTRACTION_ERROR_MESSAGES[EXTRACTION_ERROR_CODES.tooLarge],
    );
  });

  it('fails a document without text', async () => {
    const extractor = buildExtractor({ original: '   \n  ' });
    expect(await run(extractor)).toEqual({ batchItemFailures: [] });
    failed(
      extractor,
      EXTRACTION_ERROR_CODES.empty,
      EXTRACTION_ERROR_MESSAGES[EXTRACTION_ERROR_CODES.empty],
    );
    expect(extractor.objects.files.has(CLEAN_KEY)).toBe(false);
  });

  it('fails an unsupported content type', async () => {
    const extractor = buildExtractor({ contentType: 'image/png' as never });
    expect(await run(extractor)).toEqual({ batchItemFailures: [] });
    failed(
      extractor,
      EXTRACTION_ERROR_CODES.unsupportedType,
      EXTRACTION_ERROR_MESSAGES[EXTRACTION_ERROR_CODES.unsupportedType],
    );
  });

  it('has a message for every extraction error code', () => {
    expect(Object.keys(EXTRACTION_ERROR_MESSAGES).sort()).toEqual(
      Object.values(EXTRACTION_ERROR_CODES).sort(),
    );
  });
});

describe('document extractor transient failures', () => {
  const unavailable = () => {
    const extractor = buildExtractor();
    extractor.objects.readBytes.mockRejectedValue(new Error('s3 no disponible'));
    return extractor;
  };

  it('returns the message for retry while receives remain', async () => {
    const extractor = unavailable();
    expect(await run(extractor, 1)).toEqual({
      batchItemFailures: [{ itemIdentifier: 'mensaje-0' }],
    });
    expect(stored(extractor)?.status).toBe('processing');
  });

  it('retries when the OCR reader fails', async () => {
    const extractor = buildExtractor({
      contentType: PDF,
      original: fixtureBytes('cip-ficticio-escaneado.pdf'),
      readScannedPdf: async () => {
        throw new Error('modelo no disponible');
      },
    });
    expect(await run(extractor, 2)).toEqual({
      batchItemFailures: [{ itemIdentifier: 'mensaje-0' }],
    });
    expect(stored(extractor)?.status).toBe('processing');
  });

  it('marks the document failed with a stable code on the last receive', async () => {
    const extractor = unavailable();
    expect(await run(extractor, MAX_RECEIVES)).toEqual({ batchItemFailures: [] });
    expect(stored(extractor)).toMatchObject({
      status: 'failed',
      error: { ...GENERIC_EXTRACTION_ERROR, trace_id: 'mensaje-0' },
    });
    expect(GENERIC_EXTRACTION_ERROR.code).toBe(GENERIC_EXTRACTION_ERROR_CODE);
  });

  it('keeps the message for the dead letter queue when failing the document also fails', async () => {
    const extractor = unavailable();
    extractor.documents.fail = async () => {
      throw new Error('dynamodb no disponible');
    };
    expect(await run(extractor, MAX_RECEIVES)).toEqual({
      batchItemFailures: [{ itemIdentifier: 'mensaje-0' }],
    });
    expect(stored(extractor)?.status).toBe('processing');
  });

  it('logs the error name when the state store fails without the message', async () => {
    const extractor = buildExtractor();
    extractor.documents.get = async () => {
      throw new Error(`fallo con ${FILE_NAME}`);
    };
    await run(extractor, 1);
    const logs = extractor.logLines.join('\n');
    expect(logs).toContain('document_extractor_error');
    expect(logs).not.toContain(FILE_NAME);
  });

  it('retries when the state store fails', async () => {
    const extractor = buildExtractor();
    extractor.documents.get = async () => {
      throw new Error('dynamodb no disponible');
    };
    expect(await run(extractor, 1)).toEqual({
      batchItemFailures: [{ itemIdentifier: 'mensaje-0' }],
    });
  });
});

describe('document extractor logs', () => {
  it('never include the file name or the extracted text', async () => {
    const extractor = buildExtractor({ original: 'Contenido reservado del certificado.' });
    await run(extractor);
    const failing = buildExtractor();
    failing.objects.readBytes.mockRejectedValue(new Error(`fallo con ${FILE_NAME}`));
    await run(failing, 1);
    await run(failing, MAX_RECEIVES);
    const logs = [...extractor.logLines, ...failing.logLines].join('\n');
    expect(logs).not.toContain(FILE_NAME);
    expect(logs).not.toContain('Contenido reservado');
    expect(logs).toContain('document_extracted');
  });
});
