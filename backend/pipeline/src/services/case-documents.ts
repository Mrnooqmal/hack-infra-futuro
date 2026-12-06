import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Source } from '@hif/contracts';
import { getRepoRoot } from '../config/index.ts';
import { CASE_DOCUMENTS_CONFIG, CASE_DOCUMENTS_DIR } from '../constants/case-files.ts';
import { configPath, dataPath } from '../constants/paths.ts';
import { MAX_EXCERPT_CHARS } from '../../../src/constants/case-file-agent.ts';
import { extractDocument } from '../../../src/services/case-documents/extract-document.ts';
import type { CaseDocumentText } from '../../../src/services/case-file-agent/document-review.ts';

interface CaseDocumentEntry {
  settlement_id: string;
  document_id: string;
  title: string;
  file: string;
  content_type: string;
}

interface CaseDocumentsConfig {
  max_bytes: number;
  documents: CaseDocumentEntry[];
}

export interface CaseDocuments {
  sources: Source[];
  texts: Map<string, string>;
  documents: CaseDocumentText[];
}

const caseDocumentSlug = (entry: CaseDocumentEntry): string =>
  `${entry.settlement_id}-${entry.document_id}`;

const readConfig = (): CaseDocumentsConfig =>
  JSON.parse(readFileSync(configPath(CASE_DOCUMENTS_CONFIG), 'utf-8')) as CaseDocumentsConfig;

const toSource = (entry: CaseDocumentEntry, text: string, retrievedAt: string): Source => ({
  id: `uploaded_document:${caseDocumentSlug(entry)}`,
  type: 'uploaded_document',
  title: entry.title,
  url: null,
  reference: entry.document_id,
  excerpt: text.slice(0, MAX_EXCERPT_CHARS),
  data_date: null,
  retrieved_at: retrievedAt,
});

export const loadCaseDocuments = async (
  settlementId: string,
  deps: { readScannedPdf: (bytes: Uint8Array) => Promise<string>; now: () => Date },
): Promise<CaseDocuments> => {
  const config = readConfig();
  const entries = config.documents.filter((entry) => entry.settlement_id === settlementId);
  mkdirSync(dataPath(...CASE_DOCUMENTS_DIR), { recursive: true });
  const loaded = await Promise.all(
    entries.map(async (entry) => {
      const bytes = new Uint8Array(readFileSync(resolve(getRepoRoot(), entry.file)));
      const extracted = await extractDocument(
        { bytes, contentType: entry.content_type },
        { maxBytes: config.max_bytes, readScannedPdf: deps.readScannedPdf },
      );
      const slug = caseDocumentSlug(entry);
      writeFileSync(join(dataPath(...CASE_DOCUMENTS_DIR), `${slug}.md`), `${extracted.text}\n`);
      return {
        slug,
        text: extracted.text,
        source: toSource(entry, extracted.text, deps.now().toISOString()),
      };
    }),
  );
  return {
    sources: loaded.map((item) => item.source),
    texts: new Map(loaded.map((item) => [item.slug, item.text])),
    documents: loaded.map(({ slug, text, source }) => ({
      slug,
      source_id: source.id,
      title: source.title,
      text,
      retrieved_at: source.retrieved_at,
    })),
  };
};
