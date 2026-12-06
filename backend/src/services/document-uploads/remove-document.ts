import type { CaseDocument } from '@hif/contracts';
import {
  DOCUMENT_RETIRED_REASON,
  DOCUMENTS_CHANGED_MESSAGE_TYPE,
} from '../../constants/document-uploads';
import { ERRORS } from '../../constants/errors';
import { AppError } from '../../errors/app-error';
import type { DocumentEventsQueue } from '../../integrations/queue/document-events-queue';
import type { Logger } from '../../logging/logger';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import { isActiveDocument } from '../../repositories/document-lifecycle';

export interface RemoveDocumentDeps {
  documents: CaseDocumentsRepository;
  events: DocumentEventsQueue;
  now: () => Date;
  logger: Logger;
}

const loadRemovable = async (
  settlementId: string,
  documentId: string,
  deps: RemoveDocumentDeps,
): Promise<CaseDocument> => {
  const document = await deps.documents.get(settlementId, documentId);
  if (!document) {
    throw new AppError(ERRORS.documentNotFound);
  }
  if (document.retired_reason === DOCUMENT_RETIRED_REASON.replaced) {
    throw new AppError(ERRORS.documentAlreadyReplaced);
  }
  return document;
};

const retireIfActive = async (document: CaseDocument, deps: RemoveDocumentDeps): Promise<void> => {
  if (!isActiveDocument(document)) {
    return;
  }
  await deps.documents.retire(document.settlement_id, document.document_id, {
    reason: DOCUMENT_RETIRED_REASON.removed,
    replacedBy: null,
    at: deps.now().toISOString(),
  });
};

export const removeDocument = async (
  settlementId: string,
  documentId: string,
  deps: RemoveDocumentDeps,
): Promise<CaseDocument> => {
  const document = await loadRemovable(settlementId, documentId, deps);
  await retireIfActive(document, deps);
  await deps.events.notifyDocumentsChanged({
    type: DOCUMENTS_CHANGED_MESSAGE_TYPE,
    settlement_id: settlementId,
  });
  deps.logger.info('document_removed', { settlement_id: settlementId, document_id: documentId });
  return loadRemovable(settlementId, documentId, deps);
};
