import { describe, expect, it } from 'vitest';
import { loadCaseDocumentsReaderConfig } from '../../src/config/case-documents-reader';
import { loadDocumentsApiConfig } from '../../src/config/documents-api';

const API_ENV = {
  CASE_DOCUMENTS_TABLE_NAME: 'tabla-documentos',
  ARTIFACTS_BUCKET_NAME: 'bucket',
  CASE_DOCUMENTS_PREFIX: 'evidence/case-documents/',
  DATA_KMS_KEY_ARN: 'arn:aws:kms:us-east-1:111122223333:key/llave',
  CASE_DOCUMENT_QUEUE_URL: 'https://sqs.us-east-1.amazonaws.com/111122223333/eventos-documentos',
  DOCUMENT_MAX_BYTES: '10485760',
  DOCUMENT_MAX_PER_SETTLEMENT: '10',
  DOCUMENT_UPLOAD_URL_TTL_SECONDS: '300',
  DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS: '900',
};

describe('documents api configuration', () => {
  it('loads and types every value', () => {
    expect(loadDocumentsApiConfig(API_ENV)).toEqual({
      tableName: 'tabla-documentos',
      artifactsBucketName: 'bucket',
      documentsPrefix: 'evidence/case-documents/',
      dataKeyArn: 'arn:aws:kms:us-east-1:111122223333:key/llave',
      documentQueueUrl: 'https://sqs.us-east-1.amazonaws.com/111122223333/eventos-documentos',
      maxBytes: 10485760,
      maxPerSettlement: 10,
      uploadUrlTtlSeconds: 300,
      pendingUploadExpirySeconds: 900,
    });
  });

  it.each(Object.keys(API_ENV))('names %s when it is missing', (key) => {
    const env = Object.fromEntries(Object.entries(API_ENV).filter(([name]) => name !== key));
    expect(() => loadDocumentsApiConfig(env)).toThrow(key);
  });

  it.each([
    'DOCUMENT_MAX_BYTES',
    'DOCUMENT_MAX_PER_SETTLEMENT',
    'DOCUMENT_UPLOAD_URL_TTL_SECONDS',
    'DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS',
  ])('rejects %s when it is not a positive integer', (key) => {
    ['0', '-5', '1.5', 'diez'].forEach((value) => {
      expect(() => loadDocumentsApiConfig({ ...API_ENV, [key]: value })).toThrow(key);
    });
  });

  it('rejects a pending expiry shorter than the signed URL lifetime', () => {
    expect(() =>
      loadDocumentsApiConfig({ ...API_ENV, DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS: '299' }),
    ).toThrow('DOCUMENT_PENDING_UPLOAD_EXPIRY_SECONDS');
  });
});

describe('case documents reader configuration', () => {
  it('loads the table, bucket and prefix', () => {
    expect(loadCaseDocumentsReaderConfig(API_ENV)).toEqual({
      tableName: 'tabla-documentos',
      artifactsBucketName: 'bucket',
      documentsPrefix: 'evidence/case-documents/',
    });
  });

  it('names the missing key', () => {
    expect(() => loadCaseDocumentsReaderConfig({ ARTIFACTS_BUCKET_NAME: 'bucket' })).toThrow(
      'CASE_DOCUMENTS_TABLE_NAME, CASE_DOCUMENTS_PREFIX',
    );
  });
});
