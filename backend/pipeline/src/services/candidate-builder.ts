import type { Land } from '@hif/contracts';
import { DEFAULT_PROFILE, DISTANCE_DECIMALS, POINTS_DECIMALS } from '../constants/engine.ts';
import { blockingIssues, candidateConstraints } from './hard-constraints.ts';
import {
  capacityFitNormalized,
  linearScore,
  pointsFor,
  riskLevels,
  riskNormalized,
  roundNormalized,
  roundTo,
  scoredRiskTypes,
  servicesNormalized,
} from './scoring.ts';
import type { BreakdownItem, Candidate, CriterionKey, Rules } from '../types/engine.ts';

interface RawCriterion {
  raw_value: unknown;
  normalized: number;
  source_ids: string[];
}

const servicesRaw = (services: Land['services']): unknown =>
  [services.school_m, services.health_center_m, services.transport_m].some(
    (meters) => typeof meters === 'number',
  )
    ? {
        school_m: services.school_m ?? null,
        health_center_m: services.health_center_m ?? null,
        transport_m: services.transport_m ?? null,
      }
    : null;

const riskSourceIds = (land: Land, rules: Rules): string[] => {
  const types = scoredRiskTypes(rules);
  return [
    ...new Set(land.risks.filter((risk) => types.includes(risk.type)).map((r) => r.source_id)),
  ];
};

const rawCriteria = (
  land: Land,
  distanceM: number,
  households: number,
  rules: Rules,
): Record<CriterionKey, RawCriterion> => {
  const levels = riskLevels(land.risks, rules);
  const capacity = land.estimated_capacity_households ?? null;
  return {
    distance: {
      raw_value: distanceM,
      normalized: linearScore(distanceM, rules.distance_scoring_m),
      source_ids: [],
    },
    capacity_fit: {
      raw_value: capacity,
      normalized: capacityFitNormalized(capacity, households),
      source_ids: capacity === null || !land.prc_zone?.source_id ? [] : [land.prc_zone.source_id],
    },
    risk: {
      raw_value: levels,
      normalized: riskNormalized(levels, rules),
      source_ids: riskSourceIds(land, rules),
    },
    services: {
      raw_value: servicesRaw(land.services),
      normalized: servicesNormalized(land.services, rules),
      source_ids: land.services.source_ids ?? [],
    },
    legal_clean: { raw_value: null, normalized: 0, source_ids: [] },
  };
};

const breakdownItem = (
  key: CriterionKey,
  raw: RawCriterion,
  weight: number,
  blocked: boolean,
): BreakdownItem => {
  const normalized = blocked ? 0 : roundNormalized(raw.normalized);
  return {
    key,
    raw_value: raw.raw_value,
    normalized,
    weight,
    points: pointsFor(weight, normalized),
    source_ids: raw.source_ids,
  };
};

export const buildCandidate = (
  land: Land,
  distanceM: number,
  households: number,
  rules: Rules,
): Candidate => {
  const issues = blockingIssues(land, candidateConstraints(rules), rules);
  const roundedDistance = roundTo(distanceM, DISTANCE_DECIMALS);
  const raw = rawCriteria(land, roundedDistance, households, rules);
  const weights = rules.profiles[DEFAULT_PROFILE]?.weights;
  if (!weights) {
    throw new Error(`Missing profile ${DEFAULT_PROFILE} in rules`);
  }
  const breakdown = rules.weights_editable.map((key) =>
    breakdownItem(key, raw[key], weights[key], issues.length > 0),
  );
  return {
    land_id: land.id,
    score: roundTo(
      breakdown.reduce((sum, item) => sum + item.points, 0),
      POINTS_DECIMALS,
    ),
    distance_m: roundedDistance,
    breakdown,
    blocking_issues: issues,
  };
};
