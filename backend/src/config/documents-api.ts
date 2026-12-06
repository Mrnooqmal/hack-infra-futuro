import { positiveInteger, readRequiredKeys } from './env';

const KEYS = [
  'CASE_DOCUMENTS_TABLE_NAME',
  'ARTIFACTS_BUCKET_NAME',
  'CASE_DOCUMENTS_PREFIX',
  'DATA_KMS_KEY_ARN',
  'CASE_DOCUMENT_QUEUE_URL',
  'DOCUMENT_MAX_BYTES',
  'DOCUMENT_MAX_PER_SETTLEMENT',
  'DOCUMENT_UPLOAD_URL_TTL_SECONDS',
  'DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS',
] as const;

export interface DocumentsApiConfig {
  tableName: string;
  artifactsBucketName: string;
  documentsPrefix: string;
  dataKeyArn: string;
  documentQueueUrl: string;
  maxBytes: number;
  maxPerSettlement: number;
  uploadUrlTtlSeconds: number;
  pendingUploadExpirySeconds: number;
}

export const loadDocumentsApiConfig = (
  env: NodeJS.ProcessEnv = process.env,
): DocumentsApiConfig => {
  const values = readRequiredKeys(env, KEYS);
  const uploadUrlTtlSeconds = positiveInteger(
    'DOCUMENT_UPLOAD_URL_TTL_SECONDS',
    values.DOCUMENT_UPLOAD_URL_TTL_SECONDS,
  );
  const pendingUploadExpirySeconds = positiveInteger(
    'DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS',
    values.DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS,
  );
  if (pendingUploadExpirySeconds < uploadUrlTtlSeconds) {
    throw new Error(
      'DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS must not be shorter than DOCUMENT_UPLOAD_URL_TTL_SECONDS',
    );
  }
  return {
    tableName: values.CASE_DOCUMENTS_TABLE_NAME,
    artifactsBucketName: values.ARTIFACTS_BUCKET_NAME,
    documentsPrefix: values.CASE_DOCUMENTS_PREFIX,
    dataKeyArn: values.DATA_KMS_KEY_ARN,
    documentQueueUrl: values.CASE_DOCUMENT_QUEUE_URL,
    maxBytes: positiveInteger('DOCUMENT_MAX_BYTES', values.DOCUMENT_MAX_BYTES),
    maxPerSettlement: positiveInteger(
      'DOCUMENT_MAX_PER_SETTLEMENT',
      values.DOCUMENT_MAX_PER_SETTLEMENT,
    ),
    uploadUrlTtlSeconds,
    pendingUploadExpirySeconds,
  };
};
