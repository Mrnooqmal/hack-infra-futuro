import rules from '../../../../config/rules.json';
import { ROBUSTNESS_SEED } from '../../constants/map';
import { WEIGHT_KEYS, rankCandidates, weightTotal, type Weights } from './ranking';

export const ROBUSTNESS = {
  simulations: rules.robustness.simulations,
  perturbation: rules.robustness.weight_perturbation,
  stableThreshold: rules.robustness.stable_threshold,
  seed: ROBUSTNESS_SEED,
} as const;

type Rankable = Parameters<typeof rankCandidates>[0][number];

export type Robustness = {
  topLandId: string;
  topCandidateShare: number;
  simulations: number;
  stable: boolean;
  challenger: { landId: string; share: number } | null;
  shares: Record<string, number>;
};

const UINT32 = 2 ** 32;

const seededRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32;
  };
};

const perturb = (weights: Weights, amount: number, random: () => number): Weights =>
  Object.fromEntries(
    WEIGHT_KEYS.map((key) => [key, Math.max(0, weights[key] * (1 + (random() * 2 - 1) * amount))]),
  ) as Weights;

const mostFrequentOther = (wins: Map<string, number>, topLandId: string, simulations: number) => {
  const [landId, count] = [...wins.entries()]
    .filter(([id]) => id !== topLandId)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? [null, 0];
  return landId ? { landId, share: count / simulations } : null;
};

export const simulateRobustness = (
  candidates: Rankable[],
  weights: Weights,
  options = ROBUSTNESS,
): Robustness | null => {
  const eligible = candidates.filter((candidate) => candidate.eligible);
  if (eligible.length < 2 || weightTotal(weights) === 0) return null;
  const topLandId = rankCandidates(eligible, weights)[0]?.landId;
  if (!topLandId) return null;
  const random = seededRandom(options.seed);
  const wins = new Map<string, number>();
  for (let run = 0; run < options.simulations; run += 1) {
    const winner = rankCandidates(eligible, perturb(weights, options.perturbation, random))[0];
    if (winner) wins.set(winner.landId, (wins.get(winner.landId) ?? 0) + 1);
  }
  const topCandidateShare = (wins.get(topLandId) ?? 0) / options.simulations;
  return {
    topLandId,
    topCandidateShare,
    simulations: options.simulations,
    stable: topCandidateShare >= options.stableThreshold,
    challenger: mostFrequentOther(wins, topLandId, options.simulations),
    shares: Object.fromEntries(
      eligible.map((candidate) => [
        candidate.landId,
        (wins.get(candidate.landId) ?? 0) / options.simulations,
      ]),
    ),
  };
};
