import { legalDocument, readCleanDocument } from '../sources/legal-documents.ts';
import type { ProcedureTemplatesConfig } from '../sources/procedure-templates.ts';
import type { SourceRecord } from '../types/settlement.ts';
import { documentArticleSource } from './document-articles.ts';

export const documentArticleSources = (config: ProcedureTemplatesConfig): SourceRecord[] => {
  const texts = new Map<string, string>();
  const textOf = (slug: string): string => {
    const cached = texts.get(slug) ?? readCleanDocument(slug);
    texts.set(slug, cached);
    return cached;
  };
  return Object.entries(config.document_articles).map(([id, ref]) =>
    documentArticleSource(id, ref, legalDocument(ref.document), textOf(ref.document)),
  );
};
