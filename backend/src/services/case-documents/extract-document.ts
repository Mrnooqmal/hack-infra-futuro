import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import {
  CASE_DOCUMENT_CONTENT_TYPES,
  EXTRACTION_ERROR_CODES,
  MAX_PDF_PAGES,
  MIN_TEXT_CHARS_PER_PAGE,
} from '../../constants/case-documents';
import { redactDocumentText } from '../../integrations/documents/document-redaction';

export interface ExtractDocumentInput {
  bytes: Uint8Array;
  contentType: string;
}

export interface ExtractedDocument {
  text: string;
  extraction: 'text' | 'ocr';
  pages: number | null;
}

export interface ExtractDocumentDeps {
  maxBytes: number;
  readScannedPdf: (bytes: Uint8Array) => Promise<string>;
}

type ErrorCode = (typeof EXTRACTION_ERROR_CODES)[keyof typeof EXTRACTION_ERROR_CODES];

export class DocumentExtractionError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
    this.name = 'DocumentExtractionError';
  }
}

const normalizeText = (text: string): string =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const visibleChars = (text: string): number => text.replace(/\s/g, '').length;

const looksScanned = (pageTexts: string[]): boolean =>
  pageTexts.reduce((total, page) => total + visibleChars(page), 0) <
  pageTexts.length * MIN_TEXT_CHARS_PER_PAGE;

const extractPdf = async (
  bytes: Uint8Array,
  deps: ExtractDocumentDeps,
): Promise<Omit<ExtractedDocument, 'text'> & { raw: string }> => {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  if (totalPages > MAX_PDF_PAGES) {
    throw new DocumentExtractionError(EXTRACTION_ERROR_CODES.tooManyPages);
  }
  if (looksScanned(text)) {
    return { raw: await deps.readScannedPdf(bytes), extraction: 'ocr', pages: totalPages };
  }
  return { raw: text.join('\n\n'), extraction: 'text', pages: totalPages };
};

const extractDocx = async (bytes: Uint8Array) => ({
  raw: (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value,
  extraction: 'text' as const,
  pages: null,
});

const extractPlain = (bytes: Uint8Array) => ({
  raw: new TextDecoder('utf-8').decode(bytes),
  extraction: 'text' as const,
  pages: null,
});

const extractRaw = (input: ExtractDocumentInput, deps: ExtractDocumentDeps) => {
  switch (input.contentType) {
    case CASE_DOCUMENT_CONTENT_TYPES.pdf:
      return extractPdf(input.bytes, deps);
    case CASE_DOCUMENT_CONTENT_TYPES.docx:
      return extractDocx(input.bytes);
    case CASE_DOCUMENT_CONTENT_TYPES.text:
    case CASE_DOCUMENT_CONTENT_TYPES.markdown:
      return Promise.resolve(extractPlain(input.bytes));
    default:
      throw new DocumentExtractionError(EXTRACTION_ERROR_CODES.unsupportedType);
  }
};

export const extractDocument = async (
  input: ExtractDocumentInput,
  deps: ExtractDocumentDeps,
): Promise<ExtractedDocument> => {
  if (input.bytes.byteLength > deps.maxBytes) {
    throw new DocumentExtractionError(EXTRACTION_ERROR_CODES.tooLarge);
  }
  const { raw, extraction, pages } = await extractRaw(input, deps);
  const text = redactDocumentText(normalizeText(raw));
  if (visibleChars(text) === 0) {
    throw new DocumentExtractionError(EXTRACTION_ERROR_CODES.empty);
  }
  return { text, extraction, pages };
};
