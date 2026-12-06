export const DEFAULT_COMMUNE = 'Viña del Mar';

export const DATA_FILES = {
  settlements: 'processed/settlements.geojson',
  lands: 'processed/lands.geojson',
  evaluations: 'processed/evaluations.json',
  communeSummary: 'processed/commune_summary.json',
  report: (settlementId: string) => `processed/reports/${encodeURIComponent(settlementId)}.json`,
  agentRun: (runId: string) => `processed/agent-runs/${encodeURIComponent(runId)}.json`,
} as const;

export const MAP_VIEW = {
  fitPaddingPx: 48,
  selectZoom: 15,
  flyDurationMs: 800,
  maxZoom: 18,
} as const;

export const MARKER_RADIUS_PX = {
  min: 6,
  max: 22,
} as const;

export const SELECTION_RING_PX = 4;

export const MARKER_STROKE_PX = 2;

export const LAND_OUTLINE_PX = 1.5;

export const LAND_FILL_OPACITY = 0.4;

export const LAND_DISCARDED_DASH = [2, 2] as const;

export const BALANCE_TICKS = {
  step: 1000,
  minorEvery: 2,
  minEndGap: 0.04,
} as const;

export const VISIBLE_CANDIDATES = 4;

export const CANDIDATE_OUTLINE_PX = 3;

export const WEIGHT_SLIDER = { min: 0, max: 1, step: 0.05 } as const;

export const ROBUSTNESS_SEED = 20261206;
