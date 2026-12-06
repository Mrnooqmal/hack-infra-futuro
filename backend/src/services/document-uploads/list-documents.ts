import type { CaseDocument, CaseDocumentList } from '@hif/contracts';
import { DOCUMENT_STATUS } from '../../constants/document-uploads';
import { ERRORS } from '../../constants/errors';
import { toApiError } from '../../errors/app-error';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import { hasUploadExpired } from './upload-expiry';

export interface ListDocumentsDeps {
  documents: CaseDocumentsRepository;
  now: () => Date;
  pendingUploadExpirySeconds: number;
}

const presented = (document: CaseDocument, traceId: string, deps: ListDocumentsDeps) =>
  hasUploadExpired(document, deps.now(), deps.pendingUploadExpirySeconds)
    ? {
        ...document,
        status: DOCUMENT_STATUS.failed,
        error: toApiError(ERRORS.uploadExpired, traceId),
      }
    : document;

const byCreation = (a: CaseDocument, b: CaseDocument): number =>
  a.created_at.localeCompare(b.created_at) || a.document_id.localeCompare(b.document_id);

export const listCaseDocuments = async (
  settlementId: string,
  traceId: string,
  deps: ListDocumentsDeps,
): Promise<CaseDocumentList> => {
  const stored = await deps.documents.listBySettlement(settlementId);
  return {
    settlement_id: settlementId,
    documents: stored.sort(byCreation).map((document) => presented(document, traceId, deps)),
  };
};
