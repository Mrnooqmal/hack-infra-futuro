import { existsSync, readFileSync } from 'node:fs';
import type { Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { SOURCES_OUTPUT } from '../src/constants/sources.ts';
import { dataPath } from '../src/constants/paths.ts';
import { documentSlug, readableDocumentSources } from '../src/services/readable-documents.ts';
import {
  cleanDocumentPath,
  legalDocuments,
  type LegalDocument,
} from '../src/sources/legal-documents.ts';

const document = (slug: string): LegalDocument => ({
  slug,
  title: `Documento ficticio ${slug}`,
  reference: `REF ${slug}`,
  official_url: `https://example.org/${slug}`,
  extract_url: `https://example.org/${slug}`,
  data_date: null,
  retrieved_at: '2026-12-06T10:00:00.000Z',
});

const articleSource: Source = {
  id: 'uploaded_document:base-art1',
  type: 'uploaded_document',
  title: 'Artículo 1 ficticio',
  url: null,
  reference: 'Art. 1',
  excerpt: 'Texto ficticio',
  data_date: null,
  retrieved_at: '2026-12-06T10:00:00.000Z',
};

describe('readableDocumentSources', () => {
  it('offers base documents with a file, never article sources', () => {
    const sources = readableDocumentSources(
      [document('base'), document('sin-archivo')],
      [articleSource],
      (slug) => slug === 'base',
    );
    expect(sources.map(documentSlug)).toEqual(['base']);
    expect(sources[0]?.title).toBe('Documento ficticio base');
  });

  it('reuses the known source of a base document', () => {
    const known = { ...articleSource, id: 'uploaded_document:base', title: 'Conocido' };
    const [source] = readableDocumentSources([document('base')], [known], () => true);
    expect(source).toEqual(known);
  });

  it('offers every published legal document of the repo by its file slug', () => {
    const known = JSON.parse(readFileSync(dataPath(...SOURCES_OUTPUT), 'utf-8')) as Source[];
    const slugs = readableDocumentSources(legalDocuments(), known, (slug) =>
      existsSync(cleanDocumentPath(slug)),
    ).map(documentSlug);
    expect(slugs.length).toBeGreaterThan(0);
    slugs.forEach((slug) => expect(existsSync(cleanDocumentPath(slug))).toBe(true));
    expect(slugs.some((slug) => /-art/.test(slug))).toBe(false);
  });
});
