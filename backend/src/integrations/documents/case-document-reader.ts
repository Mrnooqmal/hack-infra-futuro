import { DOCUMENT_STATUS } from '../../constants/document-uploads';
import { cleanTextObjectKey } from '../../repositories/case-document-keys';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import type { TextStore } from '../../repositories/text-store';
import {
  documentSource,
  parseDocumentSlug,
} from '../../services/document-uploads/document-identity';
import { createDocumentReaderWith, type DocumentReader } from './document-reader';

export interface CaseDocumentReaderOptions {
  documents: Pick<CaseDocumentsRepository, 'get'>;
  store: TextStore;
  documentsPrefix: string;
}

export interface RoutedDocumentReaderOptions {
  general: DocumentReader;
  caseDocuments: DocumentReader;
  generalSlugs: ReadonlySet<string>;
}

export const createCaseDocumentReader = ({
  documents,
  store,
  documentsPrefix,
}: CaseDocumentReaderOptions): DocumentReader =>
  createDocumentReaderWith({
    includeUnlabeledSections: true,
    resolveSource: async (slug) => {
      const ref = parseDocumentSlug(slug);
      const document = ref && (await documents.get(ref.settlementId, ref.documentId));
      return document && document.status === DOCUMENT_STATUS.ready
        ? documentSource(document)
        : undefined;
    },
    loadText: async (slug) => {
      const ref = parseDocumentSlug(slug);
      const key = ref && cleanTextObjectKey(documentsPrefix, ref.settlementId, ref.documentId);
      const text = key && (await store.getText(key));
      if (typeof text !== 'string') {
        throw new Error(`Clean text of case document ${slug} is missing`);
      }
      return text;
    },
  });

export const createRoutedDocumentReader =
  ({ general, caseDocuments, generalSlugs }: RoutedDocumentReaderOptions): DocumentReader =>
  (slug, query) =>
    (generalSlugs.has(slug) ? general : caseDocuments)(slug, query);
