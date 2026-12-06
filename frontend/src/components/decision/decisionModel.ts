import type { DecisionRequest } from '@hif/contracts';
import {
  DEFAULT_PROFILE,
  PROFILES,
  WEIGHT_KEYS,
  rankCandidates,
  type Weights,
} from '../map/ranking';
import { simulateRobustness } from '../map/robustness';
import type { CandidateView } from '../map/settlementModel';

export type DecisionType = DecisionRequest['decision']['type'];

export type DecisionInput = {
  settlementId: string;
  type: DecisionType;
  landId: string | null;
  justification: string;
  role: string;
  profile: DecisionRequest['profile'];
  weights: Weights;
  candidates: CandidateView[];
  rulesVersion: string;
  settlementSourceIds: string[];
  decidedAt: string;
};

const SCORE_FACTOR = 100;

const roundScore = (score: number) => Math.round(score * SCORE_FACTOR) / SCORE_FACTOR;

const deviatesFromDefault = (weights: Weights) =>
  WEIGHT_KEYS.some((key) => weights[key] !== PROFILES[DEFAULT_PROFILE].weights[key]);

const robustnessFor = (candidates: CandidateView[], weights: Weights, landId: string | null) => {
  const result = simulateRobustness(candidates, weights);
  if (result) {
    return {
      top_candidate_share: landId ? (result.shares[landId] ?? 0) : 0,
      simulations: result.simulations,
    };
  }
  const eligible = candidates.filter((candidate) => candidate.eligible);
  const onlyChoice = eligible.length === 1 && eligible[0]?.landId === landId;
  return { top_candidate_share: onlyChoice ? 1 : 0, simulations: 0 };
};

export const buildDecisionRequest = (input: DecisionInput): DecisionRequest => {
  const ranked = rankCandidates(input.candidates, input.weights);
  const landId = input.type === 'relocate' ? input.landId : null;
  const assessedLandId = landId ?? ranked.find((candidate) => candidate.eligible)?.landId ?? null;
  const chosen = input.candidates.find((candidate) => candidate.landId === landId);
  return {
    settlement_id: input.settlementId,
    decision: {
      type: input.type,
      land_id: landId,
      justification: input.justification.trim() || null,
    },
    profile: input.profile,
    weights: { ...input.weights },
    weights_deviate_from_default: deviatesFromDefault(input.weights),
    ranking_snapshot: ranked.map((candidate, index) => ({
      land_id: candidate.landId,
      score: roundScore(candidate.score),
      rank: index + 1,
    })),
    robustness: robustnessFor(input.candidates, input.weights, assessedLandId),
    source_ids: [...new Set([...input.settlementSourceIds, ...(chosen?.sourceIds ?? [])])],
    rules_version: input.rulesVersion,
    decided_by_role: input.role.trim(),
    decided_at: input.decidedAt,
  };
};
