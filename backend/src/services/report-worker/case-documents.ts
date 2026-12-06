import type { CaseDocument } from '@hif/contracts';
import { IDENTIFIED_BY } from '../../constants/document-review';
import { DOCUMENT_STATUS } from '../../constants/document-uploads';
import { cleanTextObjectKey } from '../../repositories/case-document-keys';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import type { TextStore } from '../../repositories/text-store';
import type { CaseDocumentText } from '../case-file-agent/document-review';
import type { AvailableDocument } from '../case-file-agent/run-agent';
import { documentSlug, documentTitle } from '../document-uploads/document-identity';

export interface CaseDocumentTextsOptions {
  documents: Pick<CaseDocumentsRepository, 'listBySettlement'>;
  store: TextStore;
  documentsPrefix: string;
}

const readyDocuments = async (
  documents: Pick<CaseDocumentsRepository, 'listBySettlement'>,
  settlementId: string,
): Promise<CaseDocument[]> =>
  (await documents.listBySettlement(settlementId)).filter(
    (document) => document.status === DOCUMENT_STATUS.ready,
  );

export const listReadyCaseDocuments = async (
  documents: Pick<CaseDocumentsRepository, 'listBySettlement'>,
  settlementId: string,
): Promise<AvailableDocument[]> =>
  (await readyDocuments(documents, settlementId)).map((document) => ({
    slug: documentSlug({ settlementId, documentId: document.document_id }),
    title: documentTitle(document),
  }));

const agentChecklistId = (document: CaseDocument): string | null =>
  document.review?.identified_by === IDENTIFIED_BY.agent ? document.review.checklist_id : null;

const documentText = async (
  document: CaseDocument,
  settlementId: string,
  { store, documentsPrefix }: CaseDocumentTextsOptions,
): Promise<CaseDocumentText[]> => {
  const text = await store.getText(
    cleanTextObjectKey(documentsPrefix, settlementId, document.document_id),
  );
  return typeof text === 'string'
    ? [
        {
          slug: documentSlug({ settlementId, documentId: document.document_id }),
          source_id: document.source_id,
          title: documentTitle(document),
          text,
          retrieved_at: document.updated_at,
          agent_checklist_id: agentChecklistId(document),
        },
      ]
    : [];
};

export const loadReadyCaseDocumentTexts = async (
  options: CaseDocumentTextsOptions,
  settlementId: string,
): Promise<CaseDocumentText[]> => {
  const ready = await readyDocuments(options.documents, settlementId);
  const texts = await Promise.all(
    ready.map((document) => documentText(document, settlementId, options)),
  );
  return texts.flat();
};
