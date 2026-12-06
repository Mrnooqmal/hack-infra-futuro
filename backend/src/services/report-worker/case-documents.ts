import { DOCUMENT_STATUS } from '../../constants/document-uploads';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import type { AvailableDocument } from '../case-file-agent/run-agent';
import { documentSlug, documentTitle } from '../document-uploads/document-identity';

export const listReadyCaseDocuments = async (
  documents: Pick<CaseDocumentsRepository, 'listBySettlement'>,
  settlementId: string,
): Promise<AvailableDocument[]> =>
  (await documents.listBySettlement(settlementId))
    .filter((document) => document.status === DOCUMENT_STATUS.ready)
    .map((document) => ({
      slug: documentSlug({ settlementId, documentId: document.document_id }),
      title: documentTitle(document),
    }));
