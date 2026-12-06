import type { Evaluation } from '@hif/contracts';
import rules from '../../../../config/rules.json';

export type WeightKey = Evaluation['candidates'][number]['breakdown'][number]['key'];

export type Weights = Record<WeightKey, number>;

export type ProfileId = keyof typeof rules.profiles;

export const WEIGHT_KEYS = rules.weights_editable as WeightKey[];

export const PROFILES = rules.profiles as Record<ProfileId, { label: string; weights: Weights }>;

export const DEFAULT_PROFILE: ProfileId = 'default';

export const CUSTOM_PROFILE = 'custom';

const SCORE_SCALE = 100;

export const weightTotal = (weights: Weights) =>
  WEIGHT_KEYS.reduce((sum, key) => sum + weights[key], 0);

export const weightShare = (weights: Weights, key: WeightKey) => {
  const total = weightTotal(weights);
  return total === 0 ? 0 : weights[key] / total;
};

export const criteriaWithoutData = (weights: Weights, withData: ReadonlySet<WeightKey>) =>
  WEIGHT_KEYS.filter((key) => weights[key] > 0 && !withData.has(key));

export const maxReachableScore = (weights: Weights, withData: ReadonlySet<WeightKey>) =>
  Math.round(
    SCORE_SCALE *
      WEIGHT_KEYS.filter((key) => withData.has(key)).reduce(
        (sum, key) => sum + weightShare(weights, key),
        0,
      ),
  );

export const scoreFor = (normalized: Partial<Weights>, weights: Weights) => {
  const total = weightTotal(weights);
  if (total === 0) return 0;
  const sum = WEIGHT_KEYS.reduce((acc, key) => acc + weights[key] * (normalized[key] ?? 0), 0);
  return (SCORE_SCALE * sum) / total;
};

type Rankable = {
  landId: string;
  eligible: boolean;
  distanceM: number;
  normalized: Partial<Weights>;
};

const byDistanceThenId = (a: Rankable, b: Rankable) =>
  a.distanceM - b.distanceM || a.landId.localeCompare(b.landId);

export const rankCandidates = <T extends Rankable>(candidates: T[], weights: Weights) => {
  const scored = candidates.map((candidate) => ({
    ...candidate,
    score: candidate.eligible ? scoreFor(candidate.normalized, weights) : 0,
  }));
  const eligible = scored
    .filter((candidate) => candidate.eligible)
    .sort((a, b) => b.score - a.score || byDistanceThenId(a, b));
  const blocked = scored.filter((candidate) => !candidate.eligible).sort(byDistanceThenId);
  return [...eligible, ...blocked];
};

export const criteriaWithData = (evaluations: Evaluation[] | null) =>
  new Set(
    (evaluations ?? []).flatMap((evaluation) =>
      evaluation.candidates.flatMap((candidate) =>
        candidate.breakdown
          .filter((item) => item.raw_value !== null && item.raw_value !== undefined)
          .map((item) => item.key),
      ),
    ),
  );
