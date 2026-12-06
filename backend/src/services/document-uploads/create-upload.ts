import type { CaseDocument, DocumentUploadRequest, DocumentUploadTicket } from '@hif/contracts';
import { DOCUMENT_STATUS, FIRST_DOCUMENT_VERSION } from '../../constants/document-uploads';
import { ERRORS } from '../../constants/errors';
import { MILLISECONDS_PER_SECOND } from '../../constants/reports';
import { AppError } from '../../errors/app-error';
import type { UploadUrlSigner } from '../../integrations/storage/upload-url-signer';
import type { Logger } from '../../logging/logger';
import { originalObjectKey } from '../../repositories/case-document-keys';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import { isActiveDocument } from '../../repositories/document-lifecycle';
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

const newDocument = (
  input: CreateUploadInput,
  documentId: string,
  now: Date,
  replaced: CaseDocument | null,
): CaseDocument => ({
  document_id: documentId,
  series_id: replaced?.series_id ?? documentId,
  version: replaced ? replaced.version + 1 : FIRST_DOCUMENT_VERSION,
  replaces_document_id: replaced?.document_id ?? null,
  settlement_id: input.settlementId,
  file_name: input.request.file_name,
  content_type: input.request.content_type,
  size_bytes: input.request.size_bytes,
  status: DOCUMENT_STATUS.pendingUpload,
  source_id: documentSourceId({ settlementId: input.settlementId, documentId }),
  created_at: now.toISOString(),
  updated_at: now.toISOString(),
});

const isLive = (document: CaseDocument, deps: CreateUploadDeps): boolean =>
  isActiveDocument(document) &&
  document.status !== DOCUMENT_STATUS.failed &&
  !hasUploadExpired(document, deps.now(), deps.pendingUploadExpirySeconds);

const assertBelowLimit = (
  all: CaseDocument[],
  replaced: CaseDocument | null,
  deps: CreateUploadDeps,
): void => {
  const counted = all.filter(
    (document) => document.document_id !== replaced?.document_id && isLive(document, deps),
  );
  if (counted.length >= deps.maxPerSettlement) {
    throw new AppError(ERRORS.documentLimitReached);
  }
};

const replacementTarget = (
  all: CaseDocument[],
  documentId: string | undefined,
  deps: CreateUploadDeps,
): CaseDocument | null => {
  if (documentId === undefined) {
    return null;
  }
  const target = all.find((document) => document.document_id === documentId);
  if (!target) {
    throw new AppError(ERRORS.documentNotFound);
  }
  if (!isActiveDocument(target)) {
    throw new AppError(ERRORS.documentNotReplaceable);
  }
  if (all.some((other) => other.replaces_document_id === documentId && isLive(other, deps))) {
    throw new AppError(ERRORS.replacementInProgress);
  }
  return target;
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
  const all = await deps.documents.listAllBySettlement(input.settlementId);
  const target = replacementTarget(all, input.request.replaces_document_id, deps);
  assertBelowLimit(all, target, deps);
  const now = deps.now();
  const document = newDocument(input, deps.newDocumentId(), now, target);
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
