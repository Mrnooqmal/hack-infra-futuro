export const CASE_DOCUMENT_CONTENT_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  text: 'text/plain',
  markdown: 'text/markdown',
} as const;

export const MAX_PDF_PAGES = 30;

export const MIN_TEXT_CHARS_PER_PAGE = 40;

export const SCANNED_PDF_MAX_TOKENS = 8_000;

export const SCANNED_PDF_TIMEOUT_MS = 120_000;

export const EXTRACTION_ERROR_CODES = {
  tooLarge: 'document_too_large',
  unsupportedType: 'document_unsupported_type',
  tooManyPages: 'document_too_many_pages',
  empty: 'document_without_text',
} as const;

export const GENERIC_EXTRACTION_ERROR_CODE = 'document_extraction_failed';

export const S3_OBJECT_CREATED_EVENT_PREFIX = 'ObjectCreated:';

export const SQS_DEFAULT_RECEIVE_COUNT = 1;

export const DOCUMENT_CLASSIFICATION = {
  excerptChars: 6_000,
  maxTokens: 400,
  timeoutMs: 30_000,
  reasonMaxChars: 300,
  noChecklist: 'none',
} as const;
