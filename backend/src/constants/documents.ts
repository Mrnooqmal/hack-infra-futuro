export const DOCUMENT_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const PUBLISHED_DOCUMENTS_FOLDER = 'documents/';

export const DOCUMENT_FILE_EXTENSION = '.md';

export const MAX_QUERY_TERMS = 8;

export const QUERY_STOPWORDS: ReadonlySet<string> = new Set([
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'en',
  'y',
  'o',
  'para',
  'por',
  'con',
  'que',
  'se',
  'al',
  'un',
  'una',
  'su',
  'sus',
]);

export const MAX_PASSAGE_CHARS = 4_000;

export const MAX_PASSAGES = 5;

export const ZONE_CODE_PATTERN = /(?:^|[^a-z0-9])([a-z]{1,2})\s?-?\s?(\d{1,2}[a-z]?)(?![a-z0-9])/g;

export const ARTICLE_REFERENCE_PATTERN = /art(?:[ií]culo|\.)\s*(\d+)/gi;
