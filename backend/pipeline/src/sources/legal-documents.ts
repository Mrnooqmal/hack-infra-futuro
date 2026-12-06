import { readFileSync } from 'node:fs';
import { DOCUMENTS_DIR, EXTRACT_ROUTE, LEGAL_DOCUMENTS_CONFIG } from '../constants/documents.ts';
import { configPath, dataPath } from '../constants/paths.ts';
import { isCached, readCached } from '../integrations/croma/cache.ts';

export interface LegalDocument {
  slug: string;
  title: string;
  reference: string;
  official_url: string;
  extract_url: string;
  data_date: string | null;
  retrieved_at: string;
}

interface LegalDocumentsConfig {
  documents: LegalDocument[];
}

export const legalDocuments = (): LegalDocument[] =>
  (JSON.parse(readFileSync(configPath(LEGAL_DOCUMENTS_CONFIG), 'utf-8')) as LegalDocumentsConfig)
    .documents;

export const legalDocument = (slug: string): LegalDocument => {
  const document = legalDocuments().find((d) => d.slug === slug);
  if (!document) {
    throw new Error(`Unknown legal document: ${slug}`);
  }
  return document;
};

const extractBody = (document: LegalDocument) => ({ url: document.extract_url });

export const cachedExtract = (document: LegalDocument): string => {
  const body = extractBody(document);
  if (!isCached(EXTRACT_ROUTE, body)) {
    throw new Error(
      `The extract for ${document.slug} is not in data/cache; refusing to query Croma`,
    );
  }
  const data = (readCached(EXTRACT_ROUTE, body).cuerpo?.data ?? {}) as { markdown?: string };
  if (!data.markdown) {
    throw new Error(`Cached extract for ${document.slug} has no markdown`);
  }
  return data.markdown;
};

export const cleanDocumentPath = (slug: string): string => dataPath(...DOCUMENTS_DIR, `${slug}.md`);

export const readCleanDocument = (slug: string): string =>
  readFileSync(cleanDocumentPath(slug), 'utf-8');
