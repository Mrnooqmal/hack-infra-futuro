export const EVALUATIONS_OUTPUT = ['processed', 'evaluations.json'] as const;
export const COMMUNE_SUMMARY_OUTPUT = ['processed', 'commune_summary.json'] as const;
export const RULES_FILE = 'rules.json';

export const DEFAULT_PROFILE = 'default';

export const NORMALIZED_DECIMALS = 4;
export const POINTS_DECIMALS = 2;
export const DISTANCE_DECIMALS = 1;
export const POINTS_SCALE = 100;

export const MISSING_RISK_LEVEL = 'unknown';

export const BLOCKING_ISSUE_ORDER = ['risk_high', 'residential_not_allowed', 'not_vacant'] as const;

export const CRITERION_KEYS = {
  prcZoneKnown: 'prc_zone_known',
  residentialAllowed: 'residential_allowed',
  riskPrefix: 'risk_',
  services: 'services',
  legalClean: 'legal_clean',
} as const;

export const PROFILE_WEIGHT_TOLERANCE = 1e-9;
export const RISK_LEVELS = ['none', 'low', 'medium', 'high', 'unknown'] as const;
export const CANDIDATE_FILTER_KEYS = [
  'max_distance_m',
  'require_vacant',
  'require_residential_allowed',
  'exclude_risk_levels',
] as const;
export const SCORING_KEYS = ['distance_scoring_m', 'services_scoring_m'] as const;
export const SCORING_LIMIT_KEYS = ['full_points_until', 'zero_points_at'] as const;
