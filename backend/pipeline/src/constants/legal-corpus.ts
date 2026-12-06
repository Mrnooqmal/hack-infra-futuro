export const LEGAL_CORPUS_OUTPUT = ['processed', 'legal-corpus.json'] as const;
export const USE_CORPUS_FLAG = '--use-corpus';
export const DRY_RUN_FLAG = '--dry-run';
export const IMPORT_FLAG = '--import-existing';
export const FLAG_PREFIX = '--';

export const PLAN_ACTIONS = {
  run: 'run',
  alreadySearched: 'already_searched',
  overQuota: 'over_quota',
} as const;

export const LEGAL_CORPUS_LOG_EVENTS = {
  planned: 'legal_corpus_planned',
  executed: 'legal_corpus_executed',
  imported: 'legal_corpus_imported',
  failed: 'legal_corpus_failed',
} as const;
