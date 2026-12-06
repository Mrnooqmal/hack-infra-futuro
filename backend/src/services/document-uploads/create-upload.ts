import type { CaseDocument, DocumentUploadRequest, DocumentUploadTicket } from '@hif/contracts';
import { DOCUMENT_STATUS } from '../../constants/document-uploads';
import { ERRORS } from '../../constants/errors';
import { MILLISECONDS_PER_SECOND } from '../../constants/reports';
import { AppError } from '../../errors/app-error';
import type { UploadUrlSigner } from '../../integrations/storage/upload-url-signer';
import type { Logger } from '../../logging/logger';
import { originalObjectKey } from '../../repositories/case-document-keys';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import { documentSourceId } from './document-identity';
import { hasUploadExpired } from './upload-expiry';

export interface CreateUploadDeps {
  documents: CaseDocumentsRepository;
  signer: UploadUrlSigner;
  now: () => Date;
  newDocumentId: () => string;
  logger: Logger;
  documentsPrefix: string;
  maxPerSettlement: number;
  pendingUploadExpirySeconds: number;
  uploadUrlTtlSeconds: number;
}

export interface CreateUploadInput {
  settlementId: string;
  request: DocumentUploadRequest;
}

const newDocument = (input: CreateUploadInput, documentId: string, now: Date): CaseDocument => ({
  document_id: documentId,
  settlement_id: input.settlementId,
  file_name: input.request.file_name,
  content_type: input.request.content_type,
  size_bytes: input.request.size_bytes,
  status: DOCUMENT_STATUS.pendingUpload,
  source_id: documentSourceId({ settlementId: input.settlementId, documentId }),
  created_at: now.toISOString(),
  updated_at: now.toISOString(),
});

const assertBelowLimit = async (settlementId: string, deps: CreateUploadDeps): Promise<void> => {
  const now = deps.now();
  const active = (await deps.documents.listBySettlement(settlementId)).filter(
    (document) =>
      document.status !== DOCUMENT_STATUS.failed &&
      !hasUploadExpired(document, now, deps.pendingUploadExpirySeconds),
  );
  if (active.length >= deps.maxPerSettlement) {
    throw new AppError(ERRORS.documentLimitReached);
  }
};

const register = async (document: CaseDocument, deps: CreateUploadDeps): Promise<void> => {
  if (!(await deps.documents.create(document))) {
    throw new Error(`Document ${document.document_id} already exists`);
  }
};

export const createDocumentUpload = async (
  input: CreateUploadInput,
  deps: CreateUploadDeps,
): Promise<DocumentUploadTicket> => {
  await assertBelowLimit(input.settlementId, deps);
  const now = deps.now();
  const document = newDocument(input, deps.newDocumentId(), now);
  await register(document, deps);
  const signed = await deps.signer.sign({
    key: originalObjectKey(deps.documentsPrefix, document.settlement_id, document.document_id),
    contentType: document.content_type,
    sizeBytes: document.size_bytes,
    expiresInSeconds: deps.uploadUrlTtlSeconds,
  });
  deps.logger.info('document_upload_created', {
    settlement_id: document.settlement_id,
    document_id: document.document_id,
    content_type: document.content_type,
    size_bytes: document.size_bytes,
  });
  return {
    document_id: document.document_id,
    upload_url: signed.url,
    upload_headers: signed.headers,
    expires_at: new Date(
      now.getTime() + deps.uploadUrlTtlSeconds * MILLISECONDS_PER_SECOND,
    ).toISOString(),
  };
};
