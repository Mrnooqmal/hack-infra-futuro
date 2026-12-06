import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Source } from '@hif/contracts';
import {
  DOCUMENT_SLUG_PATTERN,
  MAX_PASSAGE_CHARS,
  MAX_PASSAGES,
  MAX_QUERY_TERMS,
  QUERY_STOPWORDS,
  ARTICLE_REFERENCE_PATTERN,
  ZONE_CODE_PATTERN,
} from '../../constants/documents';
import { redactDocumentText } from './document-redaction';
import type { DocumentPassage } from '../../services/case-file-agent/legal-research-port';

export interface DocumentReaderOptions {
  documentsDir: string;
  sources: Source[];
}

export interface DocumentLoaderReaderOptions {
  loadText: (slug: string) => Promise<string>;
  sources: Source[];
}

export interface DocumentSourceReaderOptions {
  loadText: (slug: string) => Promise<string>;
  resolveSource: (slug: string) => Promise<Source | undefined>;
  includeUnlabeledSections?: boolean;
}

export type DocumentReader = (slug: string, query: string) => Promise<DocumentPassage[]>;

interface Section {
  location: string;
  article: string | null;
  zoneCode: string | null;
  text: string;
}

const fold = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const normalized = (value: string): string => fold(value).replace(/[^a-z0-9]+/g, '');

const queryTerms = (query: string): string[] =>
  [
    ...new Set(
      fold(query)
        .split(/[^a-z0-9]+/)
        .filter((term) => term.length >= 2 && !QUERY_STOPWORDS.has(term)),
    ),
  ].slice(0, MAX_QUERY_TERMS);

const zoneCodes = (value: string): string[] =>
  [...fold(value).matchAll(ZONE_CODE_PATTERN)].map(([, letters, number]) => `${letters}${number}`);

const sectionLocation = (article: string | null, zone: string | null): string =>
  [article ? `Artículo ${article}` : null, zone ? `Zona ${zone}` : null]
    .filter((part): part is string => part !== null)
    .join(', ');

const parseSections = (text: string): Section[] => {
  const sections: Section[] = [];
  let article: string | null = null;
  let zone: string | null = null;
  let current: Omit<Section, 'text'> & { lines: string[] } = {
    location: '',
    article: null,
    zoneCode: null,
    lines: [],
  };
  const flush = () => {
    if (current.lines.join(' ').trim()) {
      sections.push({
        location: current.location,
        article: current.article,
        zoneCode: current.zoneCode,
        text: current.lines.join('\n').trim(),
      });
    }
  };
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const articleMatch = /^ARTICULO\s+(\d+)/i.exec(line);
    const zoneMatch = /^Zona\s+(.+?)\.?\s*$/i.exec(line);
    if (articleMatch?.[1]) {
      article = articleMatch[1];
      zone = null;
      flush();
      current = {
        location: sectionLocation(article, zone),
        article,
        zoneCode: null,
        lines: [line],
      };
      continue;
    }
    if (zoneMatch?.[1]) {
      zone = zoneMatch[1].trim();
      flush();
      current = {
        location: sectionLocation(article, zone),
        article,
        zoneCode: zoneCodes(zone)[0] ?? null,
        lines: [line],
      };
      continue;
    }
    current.lines.push(rawLine);
  }
  flush();
  return sections;
};

const isMarkerLine = (line: string): boolean =>
  /^ARTICULO\s+\d+/i.test(line) || /^Zona\s+/i.test(line);

const excerpt = (section: Section, terms: string[]): string => {
  const lines = section.text.split('\n');
  const scored = lines.map((line, index) => ({
    index,
    hits: terms.reduce((total, term) => total + (normalized(line).includes(term) ? 1 : 0), 0),
  }));
  const content = scored.filter(({ index }) => {
    const line = lines[index];
    return line !== undefined && !isMarkerLine(line);
  });
  const best = content.reduce(
    (current, candidate) => (candidate.hits > current.hits ? candidate : current),
    { index: 0, hits: 0 },
  );
  const start = best.hits > 0 ? best.index : 0;
  const kept: string[] = [];
  let total = 0;
  for (const line of lines.slice(start)) {
    if (total + line.length > MAX_PASSAGE_CHARS && kept.length > 0) {
      break;
    }
    kept.push(line);
    total += line.length;
  }
  return kept.join('\n').trim();
};

const termHits = (section: Section, terms: string[]): number => {
  const text = normalized(`${section.location} ${section.text}`);
  return terms.reduce((total, term) => total + (text.includes(term) ? 1 : 0), 0);
};

const isZoneSection = (section: Section, zones: string[]): boolean =>
  section.zoneCode !== null && zones.includes(section.zoneCode);

const referencedArticles = (sections: Section[], zones: string[]): Set<string> =>
  new Set(
    sections
      .filter((section) => isZoneSection(section, zones))
      .flatMap((section) => [...section.text.matchAll(ARTICLE_REFERENCE_PATTERN)])
      .map(([, article]) => article ?? ''),
  );

const rankSection = (
  section: Section,
  terms: string[],
  zones: string[],
  references: Set<string>,
) => ({
  section,
  zoneMatch: isZoneSection(section, zones),
  referenced:
    section.zoneCode === null && section.article !== null && references.has(section.article),
  hits: termHits(section, terms),
});

type RankedSection = ReturnType<typeof rankSection>;

const byRelevance = (a: RankedSection, b: RankedSection): number =>
  Number(b.zoneMatch) - Number(a.zoneMatch) ||
  Number(b.referenced) - Number(a.referenced) ||
  b.hits - a.hits;

const findSource = (sources: Source[], slug: string): Source | undefined =>
  sources.find(
    (source) => source.type === 'uploaded_document' && source.id === `uploaded_document:${slug}`,
  );

const searchableSections = (sections: Section[]): Section[] => {
  const located = sections.filter((section) => section.location);
  return located.length > 0 ? located : sections;
};

export const createDocumentReaderWith = (options: DocumentSourceReaderOptions): DocumentReader => {
  const { loadText, resolveSource, includeUnlabeledSections = false } = options;
  return async (slug, query) => {
    if (!DOCUMENT_SLUG_PATTERN.test(slug)) {
      throw new Error(`Slug de documento inválido: ${slug}`);
    }
    const source = await resolveSource(slug);
    if (!source) {
      throw new Error(`No hay fuente uploaded_document para el documento ${slug}`);
    }
    const text = await loadText(slug);
    const terms = queryTerms(query);
    const zones = zoneCodes(query);
    if (terms.length === 0 && zones.length === 0) {
      return [];
    }
    const sections = includeUnlabeledSections
      ? parseSections(text)
      : searchableSections(parseSections(text));
    const references = referencedArticles(sections, zones);
    return sections
      .map((section) => rankSection(section, terms, zones, references))
      .filter(({ hits, zoneMatch, referenced }) => hits > 0 || zoneMatch || referenced)
      .sort(byRelevance)
      .slice(0, MAX_PASSAGES)
      .map(({ section }) => ({
        slug,
        title: source.title,
        location: section.location || null,
        text: redactDocumentText(excerpt(section, terms)),
      }))
      .filter((passage) => passage.text.trim().length > 0);
  };
};

export const createDocumentReaderFrom = (options: DocumentLoaderReaderOptions): DocumentReader =>
  createDocumentReaderWith({
    loadText: options.loadText,
    resolveSource: async (slug) => findSource(options.sources, slug),
  });

export const createDocumentReader = (options: DocumentReaderOptions) =>
  createDocumentReaderFrom({
    loadText: (slug) => readFile(join(options.documentsDir, `${slug}.md`), 'utf-8'),
    sources: options.sources,
  });
