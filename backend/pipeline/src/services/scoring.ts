import type { Land } from '@hif/contracts';
import {
  MISSING_RISK_LEVEL,
  NORMALIZED_DECIMALS,
  POINTS_DECIMALS,
  POINTS_SCALE,
} from '../constants/engine.ts';
import type { DistanceScoring, RiskLevel, Rules } from '../types/engine.ts';

export const roundTo = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export const roundNormalized = (value: number): number => roundTo(value, NORMALIZED_DECIMALS);

export const pointsFor = (weight: number, normalized: number): number =>
  roundTo(POINTS_SCALE * weight * normalized, POINTS_DECIMALS);

export const linearScore = (meters: number, scoring: DistanceScoring): number => {
  if (meters <= scoring.full_points_until) {
    return 1;
  }
  if (meters >= scoring.zero_points_at) {
    return 0;
  }
  return (scoring.zero_points_at - meters) / (scoring.zero_points_at - scoring.full_points_until);
};

export const scoredRiskTypes = (rules: Rules): string[] => [
  ...rules.risk_rules.blocking_types,
  ...rules.risk_rules.warning_types,
];

export const riskLevels = (risks: Land['risks'], rules: Rules): Record<string, RiskLevel> =>
  Object.fromEntries(
    scoredRiskTypes(rules).map((type) => [
      type,
      risks.find((risk) => risk.type === type)?.level ?? MISSING_RISK_LEVEL,
    ]),
  );

export const riskNormalized = (levels: Record<string, RiskLevel>, rules: Rules): number => {
  const known = Object.values(levels).filter((level) => level !== MISSING_RISK_LEVEL);
  return known.length === 0
    ? rules.risk_scores[MISSING_RISK_LEVEL]
    : Math.min(...known.map((level) => rules.risk_scores[level]));
};

export const capacityFitNormalized = (capacity: number | null, households: number): number => {
  if (capacity === null) {
    return 0;
  }
  return households > 0 ? Math.min(1, capacity / households) : 1;
};

export const servicesNormalized = (services: Land['services'], rules: Rules): number => {
  const distances = [services.school_m, services.health_center_m, services.transport_m].filter(
    (meters): meters is number => typeof meters === 'number',
  );
  return distances.length === 0
    ? 0
    : distances.reduce((sum, m) => sum + linearScore(m, rules.services_scoring_m), 0) /
        distances.length;
};
