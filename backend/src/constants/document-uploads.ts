export const DOCUMENT_STATUS = {
  pendingUpload: 'pending_upload',
  processing: 'processing',
  ready: 'ready',
  failed: 'failed',
} as const;

export const DOCUMENT_ID_BYTES = 8;

export const DOCUMENT_SOURCE_TYPE = 'uploaded_document';

export const DOCUMENT_SOURCE_ID_PREFIX = `${DOCUMENT_SOURCE_TYPE}:`;

export const DOCUMENT_SLUG_SEPARATOR = '-';

export const DOCUMENT_ORIGINAL_OBJECT = 'original';

export const DOCUMENT_CLEAN_TEXT_OBJECT = 'clean.txt';

export const UPLOAD_ENCRYPTION = 'aws:kms';

export const UPLOAD_HEADER_NAMES = {
  contentType: 'content-type',
  encryption: 'x-amz-server-side-encryption',
  kmsKeyId: 'x-amz-server-side-encryption-aws-kms-key-id',
} as const;

export const SIGNED_REQUEST_HEADERS = ['content-type', 'content-length'] as const;

export const BYTES_PER_MEGABYTE = 1024 * 1024;

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'text/plain': 'texto',
  'text/markdown': 'Markdown',
};

export const DOCUMENT_RETIRED_REASON = {
  removed: 'removed',
  replaced: 'replaced',
} as const;

export type DocumentRetiredReason =
  (typeof DOCUMENT_RETIRED_REASON)[keyof typeof DOCUMENT_RETIRED_REASON];

export const FIRST_DOCUMENT_VERSION = 1;

export const DOCUMENTS_CHANGED_MESSAGE_TYPE = 'documents_changed';
