import type { Source } from '@hif/contracts';
import type { LegalDocument } from '../sources/legal-documents.ts';

const DOCUMENT_SOURCE_TYPE = 'uploaded_document';

const documentSourceId = (slug: string): string => `${DOCUMENT_SOURCE_TYPE}:${slug}`;

const sourceFromConfig = (document: LegalDocument): Source => ({
  id: documentSourceId(document.slug),
  type: DOCUMENT_SOURCE_TYPE,
  title: document.title,
  url: document.official_url,
  reference: document.reference,
  excerpt: null,
  data_date: document.data_date,
  retrieved_at: document.retrieved_at,
});

export const readableDocumentSources = (
  documents: LegalDocument[],
  known: Source[],
  hasFile: (slug: string) => boolean,
): Source[] => {
  const knownById = new Map(known.map((source) => [source.id, source]));
  return documents
    .filter((document) => hasFile(document.slug))
    .map(
      (document) => knownById.get(documentSourceId(document.slug)) ?? sourceFromConfig(document),
    );
};

export const documentSlug = (source: Source): string =>
  source.id.slice(DOCUMENT_SOURCE_TYPE.length + 1);
