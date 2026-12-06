import { describe, expect, it } from 'vitest';
import type { Weights } from './ranking';
import { simulateRobustness } from './robustness';

const WEIGHTS: Weights = { distance: 0.5, capacity_fit: 0.5, risk: 0, services: 0, legal_clean: 0 };

const candidate = (landId: string, distance: number, capacity: number, eligible = true) => ({
  landId,
  eligible,
  distanceM: 500,
  normalized: { distance, capacity_fit: capacity },
});

describe('simulateRobustness', () => {
  it('is stable when the first candidate wins in every scenario', () => {
    const result = simulateRobustness([candidate('a', 1, 1), candidate('b', 0.2, 0.2)], WEIGHTS);
    expect(result).toMatchObject({
      topLandId: 'a',
      topCandidateShare: 1,
      stable: true,
      challenger: null,
    });
  });

  it('is fragile and names the challenger when two candidates are nearly tied', () => {
    const result = simulateRobustness([candidate('a', 1, 0.01), candidate('b', 0, 1)], WEIGHTS);
    expect(result?.stable).toBe(false);
    expect(result?.challenger?.landId).toBe(result?.topLandId === 'a' ? 'b' : 'a');
    expect(result?.topCandidateShare).toBeGreaterThan(0);
  });

  it('returns the same result on every run', () => {
    const candidates = [candidate('a', 1, 0.01), candidate('b', 0, 1)];
    expect(simulateRobustness(candidates, WEIGHTS)).toEqual(
      simulateRobustness(candidates, WEIGHTS),
    );
  });

  it('ignores blocked candidates and needs two eligible ones', () => {
    expect(
      simulateRobustness([candidate('a', 1, 1), candidate('b', 1, 1, false)], WEIGHTS),
    ).toBeNull();
  });

  it('returns null when every weight is 0', () => {
    const zero: Weights = { distance: 0, capacity_fit: 0, risk: 0, services: 0, legal_clean: 0 };
    expect(simulateRobustness([candidate('a', 1, 1), candidate('b', 0, 0)], zero)).toBeNull();
  });
});
