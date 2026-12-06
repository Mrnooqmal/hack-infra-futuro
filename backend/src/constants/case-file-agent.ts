import type { Source } from '@hif/contracts';

export const EXCERPT_REQUIRED_SOURCE_TYPES: readonly Source['type'][] = [
  'contraloria_dictamen',
  'court_ruling',
  'ley_chile',
  'uploaded_document',
  'rules_engine',
];

export const TOKENS_PER_MILLION = 1_000_000;

export const MAX_EXCERPT_CHARS = 4_000;

export const EXCERPT_SEPARATOR = '\n\n';

export const MAX_RESULTS_PER_SEARCH = 5;

export const MAX_STEP_SUMMARY_CHARS = 500;

export const MAX_DELIVERY_ATTEMPTS = 3;

export const AGENT_EFFORT_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;

export const EXTERNAL_CONTENT_TAG = 'contenido_externo';

export const STATUSES_REQUIRING_EVIDENCE: readonly string[] = ['met', 'at_risk'];

export const CATASTRO_SOURCE_PREFIX = 'minvu_catastro:';

export const BIENES_NACIONALES_SOURCE_PREFIX = 'bienes_nacionales:';

export const MAX_DRAFT_GROUNDS = 4;

export const CASE_FILE_TOOL_NAMES = {
  searchDictamenes: 'buscar_dictamenes',
  searchRulings: 'buscar_fallos',
  readArticle: 'leer_articulo',
  readDocument: 'leer_documento',
  deliverReport: 'entregar_ficha',
} as const;
