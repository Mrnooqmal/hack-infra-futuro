import type { Candidate, Coverage, CoverageStatus } from '../types/engine.ts';

const statusFor = (eligible: number, gap: number, eligibleWithCapacity: number): CoverageStatus => {
  if (eligible === 0) {
    return 'none';
  }
  if (gap === 0) {
    return 'covered';
  }
  return eligibleWithCapacity > 0 ? 'partial' : 'unknown';
};

export const isEligible = (candidate: Candidate): boolean =>
  (candidate.blocking_issues ?? []).length === 0;

export const computeCoverage = (
  rankedCandidates: Candidate[],
  households: number,
  capacityOf: (landId: string) => number | null,
): Coverage => {
  const capacities = rankedCandidates.filter(isEligible).map((c) => capacityOf(c.land_id));
  const known = capacities.filter((capacity): capacity is number => capacity !== null);
  const covered = Math.min(
    households,
    known.reduce((sum, capacity) => sum + capacity, 0),
  );
  const gap = households - covered;
  return {
    households,
    covered_households: covered,
    gap_households: gap,
    candidates_without_capacity: capacities.length - known.length,
    status: statusFor(capacities.length, gap, known.length),
  };
};
