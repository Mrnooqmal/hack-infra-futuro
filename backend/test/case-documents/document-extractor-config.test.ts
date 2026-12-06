import { describe, expect, it } from 'vitest';
import { loadDocumentExtractorConfig } from '../../src/config/document-extractor';

const ENV = {
  CASE_DOCUMENTS_TABLE_NAME: 'tabla-documentos',
  ARTIFACTS_BUCKET_NAME: 'bucket',
  CASE_DOCUMENTS_PREFIX: 'evidence/case-documents/',
  DOCUMENT_MAX_BYTES: '10485760',
  DOCUMENT_EXTRACTION_MAX_RECEIVES: '3',
  ANTHROPIC_MODEL_EXTRACT: 'modelo-de-extraccion',
  ANTHROPIC_BASE_URL: 'https://anthropic.ejemplo.test',
  ANTHROPIC_API_KEY_PARAMETER_NAME: '/hif-dev/anthropic-api-key',
  PUBLISHED_DATA_BUCKET_NAME: 'publicado',
  PUBLISHED_DATA_PREFIX: 'data/',
  REPORTS_TABLE_NAME: 'tabla-fichas',
  REPORTS_SETTLEMENT_INDEX_NAME: 'por-campamento',
  REPORTS_QUERY_PAGE_SIZE: '50',
  REPORTS_PREFIX: 'reports/',
};

describe('document extractor configuration', () => {
  it('loads and types every value', () => {
    expect(loadDocumentExtractorConfig(ENV)).toEqual({
      tableName: 'tabla-documentos',
      artifactsBucketName: 'bucket',
      documentsPrefix: 'evidence/case-documents/',
      maxBytes: 10485760,
      maxReceives: 3,
      extractionModel: 'modelo-de-extraccion',
      anthropicBaseUrl: 'https://anthropic.ejemplo.test',
      anthropicKeyParameterName: '/hif-dev/anthropic-api-key',
      publishedDataBucketName: 'publicado',
      publishedDataPrefix: 'data/',
      reportsTableName: 'tabla-fichas',
      reportsSettlementIndexName: 'por-campamento',
      reportsQueryPageSize: 50,
      reportsPrefix: 'reports/',
    });
  });

  it.each(Object.keys(ENV))('stops startup naming %s when it is missing', (key) => {
    const env = Object.fromEntries(Object.entries(ENV).filter(([name]) => name !== key));
    expect(() => loadDocumentExtractorConfig(env)).toThrow(key);
  });

  it.each(['DOCUMENT_MAX_BYTES', 'DOCUMENT_EXTRACTION_MAX_RECEIVES', 'REPORTS_QUERY_PAGE_SIZE'])(
    'rejects %s when it is not a positive integer',
    (key) => {
      expect(() => loadDocumentExtractorConfig({ ...ENV, [key]: '0' })).toThrow(key);
    },
  );
});
