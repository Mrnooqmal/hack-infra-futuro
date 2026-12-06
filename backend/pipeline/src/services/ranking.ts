import type { Candidate } from '../types/engine.ts';
import { isEligible } from './coverage.ts';

const byDistanceThenId = (a: Candidate, b: Candidate): number =>
  a.distance_m - b.distance_m || a.land_id.localeCompare(b.land_id);

export const rankCandidates = (candidates: Candidate[]): Candidate[] => {
  const eligible = candidates
    .filter(isEligible)
    .sort((a, b) => b.score - a.score || byDistanceThenId(a, b));
  const blocked = candidates.filter((c) => !isEligible(c)).sort(byDistanceThenId);
  return [...eligible, ...blocked];
};
