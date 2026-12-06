export const JOB_STATUS = {
  pending: 'pending',
  running: 'running',
  done: 'done',
  failed: 'failed',
} as const;

export const REPORT_ID_PREFIX = 'report';

export const AGENT_RUN_ID_PREFIX = 'run';

export const REPORT_ID_HASH_LENGTH = 24;

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

export const RESOURCE_ID_PATTERN = /^[A-Za-z0-9._-]{1,200}$/;

export const OBJECT_EXTENSION = '.json';

export const REPORT_GENERATED_BY = 'live';

export const MISSING_DATA_SOURCE_ID = 'manual:dato-faltante';

export const LAND_RESIDENTIAL_BLOCK = 'residential_not_allowed';

export const WORKER_DEADLINE_MARGIN_MS = 30_000;

export const MILLISECONDS_PER_SECOND = 1_000;

export const PUBLISHED_FILES = {
  settlements: 'settlements.geojson',
  lands: 'lands.geojson',
  evaluations: 'evaluations.json',
  sources: 'sources.json',
} as const;

export const STEP_UPDATE_MAX_ATTEMPTS = 3;
