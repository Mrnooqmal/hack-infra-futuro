import { CROMA_LEGAL_ROUTES } from './croma-legal';

export const LEGAL_CORPUS_VERSION = 1;

export const SEARCH_KINDS = ['dictamen', 'ruling'] as const;

export const SEARCH_ROUTES = {
  dictamen: [CROMA_LEGAL_ROUTES.dictamenesSearch],
  ruling: [CROMA_LEGAL_ROUTES.supremeCourtSearch, CROMA_LEGAL_ROUTES.appealsCourtSearch],
} as const;

export const SUPREME_COURT_PATTERN = /suprema/i;

export const TOKEN_SEPARATOR_PATTERN = /[^a-z0-9]+/;

export const DIACRITICS_PATTERN = /\p{Diacritic}/gu;

export const TEMPLATE_PLACEHOLDERS = { name: '{name}', commune: '{commune}' } as const;

export const CORPUS_JSON_INDENT = 2;

export const CORPUS_CONTENT_TYPE = 'application/json';

export const S3_MISSING_OBJECT_ERROR = 'NoSuchKey';

export const LEGAL_CORPUS_ENV_KEYS = ['LEGAL_CORPUS_BUCKET', 'LEGAL_CORPUS_OBJECT_KEY'] as const;

export const LEGAL_CORPUS_EVENTS = {
  quotaExhausted: 'legal_corpus_quota_exhausted',
  saveFailed: 'legal_corpus_save_failed',
} as const;

export const S3_SAVE_MAX_ATTEMPTS = 3;

export const S3_PRECONDITION_FAILED_ERROR = 'PreconditionFailed';

export const S3_CREATE_ONLY_CONDITION = '*';

export const SEARCH_STOP_WORDS: readonly string[] = [
  'una',
  'uno',
  'unos',
  'unas',
  'los',
  'las',
  'del',
  'por',
  'para',
  'con',
  'sin',
  'sobre',
  'que',
  'sus',
  'este',
  'esta',
  'como',
  'entre',
];
