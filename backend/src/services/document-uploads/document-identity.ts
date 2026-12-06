import type { CaseDocument, Source } from '@hif/contracts';
import { DOCUMENT_MESSAGES } from '../../constants/document-messages';
import {
  DOCUMENT_SLUG_SEPARATOR,
  DOCUMENT_SOURCE_ID_PREFIX,
  DOCUMENT_SOURCE_TYPE,
  DOCUMENT_TYPE_LABELS,
} from '../../constants/document-uploads';

export interface DocumentRef {
  settlementId: string;
  documentId: string;
}

const DATE_LENGTH = 10;

export const documentSlug = ({ settlementId, documentId }: DocumentRef): string =>
  `${settlementId}${DOCUMENT_SLUG_SEPARATOR}${documentId}`;

export const documentSourceId = (ref: DocumentRef): string =>
  `${DOCUMENT_SOURCE_ID_PREFIX}${documentSlug(ref)}`;

export const parseDocumentSlug = (slug: string): DocumentRef | null => {
  const split = slug.lastIndexOf(DOCUMENT_SLUG_SEPARATOR);
  if (split <= 0 || split === slug.length - 1) {
    return null;
  }
  return { settlementId: slug.slice(0, split), documentId: slug.slice(split + 1) };
};

export const documentTitle = (document: CaseDocument): string =>
  DOCUMENT_MESSAGES.title(
    DOCUMENT_TYPE_LABELS[document.content_type] ?? DOCUMENT_MESSAGES.unknownTypeLabel,
    document.created_at.slice(0, DATE_LENGTH),
  );

export const documentSource = (document: CaseDocument): Source => ({
  id: document.source_id,
  type: DOCUMENT_SOURCE_TYPE,
  title: documentTitle(document),
  url: null,
  reference: null,
  excerpt: null,
  data_date: null,
  retrieved_at: document.updated_at,
});
