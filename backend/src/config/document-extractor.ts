import { positiveInteger, readRequiredKeys } from './env';

const KEYS = [
  'CASE_DOCUMENTS_TABLE_NAME',
  'ARTIFACTS_BUCKET_NAME',
  'CASE_DOCUMENTS_PREFIX',
  'DOCUMENT_MAX_BYTES',
  'DOCUMENT_EXTRACTION_MAX_RECEIVES',
  'ANTHROPIC_MODEL_EXTRACT',
  'ANTHROPIC_BASE_URL',
  'ANTHROPIC_API_KEY_PARAMETER_NAME',
  'PUBLISHED_DATA_BUCKET_NAME',
  'PUBLISHED_DATA_PREFIX',
  'REPORTS_TABLE_NAME',
  'REPORTS_SETTLEMENT_INDEX_NAME',
  'REPORTS_QUERY_PAGE_SIZE',
  'REPORTS_PREFIX',
] as const;

export interface DocumentExtractorConfig {
  tableName: string;
  artifactsBucketName: string;
  documentsPrefix: string;
  maxBytes: number;
  maxReceives: number;
  extractionModel: string;
  anthropicBaseUrl: string;
  anthropicKeyParameterName: string;
  publishedDataBucketName: string;
  publishedDataPrefix: string;
  reportsTableName: string;
  reportsSettlementIndexName: string;
  reportsQueryPageSize: number;
  reportsPrefix: string;
}

export const loadDocumentExtractorConfig = (
  env: NodeJS.ProcessEnv = process.env,
): DocumentExtractorConfig => {
  const values = readRequiredKeys(env, KEYS);
  return {
    tableName: values.CASE_DOCUMENTS_TABLE_NAME,
    artifactsBucketName: values.ARTIFACTS_BUCKET_NAME,
    documentsPrefix: values.CASE_DOCUMENTS_PREFIX,
    maxBytes: positiveInteger('DOCUMENT_MAX_BYTES', values.DOCUMENT_MAX_BYTES),
    maxReceives: positiveInteger(
      'DOCUMENT_EXTRACTION_MAX_RECEIVES',
      values.DOCUMENT_EXTRACTION_MAX_RECEIVES,
    ),
    extractionModel: values.ANTHROPIC_MODEL_EXTRACT,
    anthropicBaseUrl: values.ANTHROPIC_BASE_URL,
    anthropicKeyParameterName: values.ANTHROPIC_API_KEY_PARAMETER_NAME,
    publishedDataBucketName: values.PUBLISHED_DATA_BUCKET_NAME,
    publishedDataPrefix: values.PUBLISHED_DATA_PREFIX,
    reportsTableName: values.REPORTS_TABLE_NAME,
    reportsSettlementIndexName: values.REPORTS_SETTLEMENT_INDEX_NAME,
    reportsQueryPageSize: positiveInteger(
      'REPORTS_QUERY_PAGE_SIZE',
      values.REPORTS_QUERY_PAGE_SIZE,
    ),
    reportsPrefix: values.REPORTS_PREFIX,
  };
};
