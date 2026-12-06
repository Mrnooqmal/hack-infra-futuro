import { S3Client } from '@aws-sdk/client-s3';
import type { CaseDocument } from '@hif/contracts';
import { createApiHandler } from '../../../src/handlers/api-router';
import { buildDocumentRoutes } from '../../../src/handlers/documents-routes';
import { createS3UploadUrlSigner } from '../../../src/integrations/storage/upload-url-signer';
import { createLogger } from '../../../src/logging/logger';
import type { CaseDocumentsRepository } from '../../../src/repositories/case-documents-repository';
import { SETTLEMENT_ID } from '../../reports/fixtures/case-data';
import { FIXED_NOW } from '../../reports/fixtures/api';

export { parsed } from '../../reports/fixtures/api';

export const BUCKET = 'bucket-de-prueba';
export const DOCUMENTS_PREFIX = 'evidence/case-documents/';
export const KMS_KEY_ARN = 'arn:aws:kms:us-east-1:111122223333:key/llave-de-prueba';
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PER_SETTLEMENT = 3;
export const URL_TTL_SECONDS = 300;
export const PENDING_EXPIRY_SECONDS = 900;
export const FILE_NAME = 'certificado-de-prueba.pdf';
export const PDF_TYPE = 'application/pdf';

export interface MemoryCaseDocuments extends CaseDocumentsRepository {
  items: Map<string, CaseDocument>;
}

const keyOf = (settlementId: string, documentId: string): string => `${settlementId}/${documentId}`;

export const memoryCaseDocuments = (): MemoryCaseDocuments => {
  const items = new Map<string, CaseDocument>();
  return {
    items,
    create: async (document) => {
      const key = keyOf(document.settlement_id, document.document_id);
      if (items.has(key)) {
        return false;
      }
      items.set(key, structuredClone(document));
      return true;
    },
    get: async (settlementId, documentId) =>
      structuredClone(items.get(keyOf(settlementId, documentId)) ?? null),
    listBySettlement: async (settlementId) =>
      [...items.values()]
        .filter((document) => document.settlement_id === settlementId)
        .map((document) => structuredClone(document)),
    markProcessing: async (settlementId, documentId, updatedAt) => {
      const current = items.get(keyOf(settlementId, documentId));
      if (!current || !['pending_upload', 'processing'].includes(current.status)) {
        return false;
      }
      items.set(keyOf(settlementId, documentId), {
        ...current,
        status: 'processing',
        updated_at: updatedAt,
      });
      return true;
    },
    complete: async (settlementId, documentId, completion) => {
      const current = items.get(keyOf(settlementId, documentId));
      if (current?.status !== 'processing') {
        return false;
      }
      items.set(keyOf(settlementId, documentId), {
        ...current,
        error: undefined,
        status: 'ready',
        extraction: completion.extraction,
        pages: completion.pages,
        ...(completion.review ? { review: completion.review } : {}),
        updated_at: completion.updatedAt,
      });
      return true;
    },
    fail: async (settlementId, documentId, failure) => {
      const current = items.get(keyOf(settlementId, documentId));
      if (!current || !['pending_upload', 'processing'].includes(current.status)) {
        return false;
      }
      items.set(keyOf(settlementId, documentId), {
        ...current,
        status: 'failed',
        error: failure.error,
        updated_at: failure.updatedAt,
      });
      return true;
    },
  };
};

export const storedDocument = (overrides: Partial<CaseDocument> = {}): CaseDocument => {
  const documentId = overrides.document_id ?? 'a1b2c3d4e5f60718';
  const settlementId = overrides.settlement_id ?? SETTLEMENT_ID;
  return {
    document_id: documentId,
    settlement_id: settlementId,
    file_name: FILE_NAME,
    content_type: PDF_TYPE,
    size_bytes: 2048,
    status: 'pending_upload',
    source_id: `uploaded_document:${settlementId}-${documentId}`,
    created_at: '2026-12-06T11:55:00.000Z',
    updated_at: '2026-12-06T11:55:00.000Z',
    ...overrides,
  };
};

export const testSigner = () =>
  createS3UploadUrlSigner({
    client: new S3Client({
      region: 'us-east-1',
      credentials: { accessKeyId: 'AKIDPRUEBA', secretAccessKey: 'secreto-de-prueba' },
      requestChecksumCalculation: 'WHEN_REQUIRED',
    }),
    bucket: BUCKET,
    kmsKeyArn: KMS_KEY_ARN,
  });

export const buildDocumentsApi = (options: { allowed?: string[]; ids?: string[] } = {}) => {
  const documents = memoryCaseDocuments();
  const logLines: string[] = [];
  const logger = createLogger({}, (line) => logLines.push(line));
  const ids = [...(options.ids ?? [])];
  let counter = 0;
  const clock = { now: FIXED_NOW };
  const handler = createApiHandler(
    buildDocumentRoutes({
      documents,
      signer: testSigner(),
      allowedSettlementIds: new Set(options.allowed ?? [SETTLEMENT_ID]),
      now: () => clock.now,
      newDocumentId: () => ids.shift() ?? `documento${(counter += 1)}`,
      logger,
      documentsPrefix: DOCUMENTS_PREFIX,
      maxBytes: MAX_BYTES,
      maxPerSettlement: MAX_PER_SETTLEMENT,
      uploadUrlTtlSeconds: URL_TTL_SECONDS,
      pendingUploadExpirySeconds: PENDING_EXPIRY_SECONDS,
    }),
    logger,
  );
  return { handler, documents, logLines, clock };
};
