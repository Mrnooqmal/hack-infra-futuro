import type { CommuneSummary } from '@hif/contracts';
import { COMMUNE_CODES } from '../constants/territory.ts';
import { isEligible } from './coverage.ts';
import type { PlacedLand, PlacedSettlement } from './evaluation-engine.ts';
import type { Candidate, Rules } from '../types/engine.ts';

export interface CommuneInput {
  commune: string;
  settlements: PlacedSettlement[];
  candidatesBySettlement: Map<string, Candidate[]>;
  lands: PlacedLand[];
  rules: Rules;
  generatedAt: string;
}

const eligibleLandIds = (input: CommuneInput): Set<string> =>
  new Set(
    input.settlements.flatMap((s) =>
      (input.candidatesBySettlement.get(s.properties.id) ?? [])
        .filter(isEligible)
        .map((candidate) => candidate.land_id),
    ),
  );

const sourceIds = (input: CommuneInput, eligible: PlacedLand[]): string[] =>
  [
    ...new Set([
      ...input.settlements.flatMap((s) => s.properties.source_ids),
      ...eligible.flatMap((land) => land.properties.source_ids),
    ]),
  ].sort();

export const summarizeCommune = (input: CommuneInput): CommuneSummary => {
  const ids = eligibleLandIds(input);
  const eligible = input.lands.filter((land) => ids.has(land.properties.id));
  const capacities = eligible.map((land) => land.properties.estimated_capacity_households ?? null);
  const known = capacities.filter((capacity): capacity is number => capacity !== null);
  const households = input.settlements.reduce((sum, s) => sum + s.properties.households, 0);
  const capacity = known.reduce((sum, value) => sum + value, 0);
  const code = COMMUNE_CODES[input.commune];
  if (!code) {
    throw new Error(`Unknown commune code for ${input.commune}`);
  }
  return {
    commune: input.commune,
    commune_code: code,
    settlements: input.settlements.length,
    households,
    eligible_lands: eligible.length,
    capacity_households: capacity,
    lands_without_capacity: capacities.length - known.length,
    gap_households: Math.max(0, households - capacity),
    source_ids: sourceIds(input, eligible),
    rules_version: input.rules.version,
    generated_at: input.generatedAt,
  };
};
