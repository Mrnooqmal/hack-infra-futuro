import type { Source } from '@hif/contracts';

export const EXCERPT_REQUIRED_SOURCE_TYPES: readonly Source['type'][] = [
  'contraloria_dictamen',
  'court_ruling',
  'ley_chile',
  'uploaded_document',
];

export const TOKENS_PER_MILLION = 1_000_000;
