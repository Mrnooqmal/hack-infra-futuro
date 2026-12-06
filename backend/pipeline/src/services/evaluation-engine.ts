import { centroid, distance } from '@turf/turf';
import type { Evaluation, Land, Settlement } from '@hif/contracts';
import type { Feature, Geometry, Point } from 'geojson';
import { buildCandidate } from './candidate-builder.ts';
import { computeCoverage } from './coverage.ts';
import { rankCandidates } from './ranking.ts';
import { recommend, settlementCriteria } from './settlement-evaluator.ts';
import type { Candidate, Rules } from '../types/engine.ts';

export interface PlacedSettlement {
  properties: Settlement;
  center: Feature<Point>;
}

export interface PlacedLand {
  properties: Land;
  center: Feature<Point>;
}

export interface EngineInput {
  settlements: PlacedSettlement[];
  lands: PlacedLand[];
  rules: Rules;
  generatedAt: string;
}

export const placeFeature = <Properties>(
  geometry: Geometry,
  properties: Properties,
): { properties: Properties; center: Feature<Point> } => ({
  properties,
  center: centroid(geometry),
});

export const candidatesFor = (
  settlement: PlacedSettlement,
  lands: PlacedLand[],
  rules: Rules,
): Candidate[] =>
  rankCandidates(
    lands
      .filter((land) => land.properties.commune === settlement.properties.commune)
      .map((land) => ({
        land,
        meters: distance(settlement.center, land.center, { units: 'meters' }),
      }))
      .filter(({ meters }) => meters <= rules.candidate_filters.max_distance_m)
      .map(({ land, meters }) =>
        buildCandidate(land.properties, meters, settlement.properties.households, rules),
      ),
  );

const capacityLookup =
  (lands: PlacedLand[]) =>
  (landId: string): number | null =>
    lands.find((land) => land.properties.id === landId)?.properties.estimated_capacity_households ??
    null;

export const evaluateSettlement = (
  settlement: PlacedSettlement,
  candidates: Candidate[],
  input: EngineInput,
): Evaluation => {
  const recommendation = recommend(settlement.properties, input.rules);
  const shown = recommendation === 'stay' ? [] : candidates;
  return {
    settlement_id: settlement.properties.id,
    recommendation,
    criteria: settlementCriteria(settlement.properties, candidates, input.rules),
    candidates: shown,
    rules_version: input.rules.version,
    generated_at: input.generatedAt,
    coverage:
      recommendation === 'stay'
        ? null
        : computeCoverage(shown, settlement.properties.households, capacityLookup(input.lands)),
  };
};
