import { describe, expect, it } from 'vitest';
import {
  criteriaWithoutData,
  maxReachableScore,
  PROFILES,
  rankCandidates,
  scoreFor,
  weightShare,
  type WeightKey,
  type Weights,
} from './ranking';

const ZERO: Weights = { distance: 0, capacity_fit: 0, risk: 0, services: 0, legal_clean: 0 };

const candidate = (
  landId: string,
  eligible: boolean,
  distanceM: number,
  normalized: Partial<Weights>,
) => ({
  landId,
  eligible,
  distanceM,
  normalized,
});

const near = candidate('near', true, 200, { distance: 1, capacity_fit: 0.2 });
const big = candidate('big', true, 1200, { distance: 0.25, capacity_fit: 1 });
const blocked = candidate('blocked', false, 100, { distance: 1, capacity_fit: 1 });

describe('scoreFor', () => {
  it('matches the engine formula when weights sum to one', () => {
    const weights = PROFILES.default.weights;
    expect(scoreFor(near.normalized, weights)).toBeCloseTo(
      100 * (weights.distance + weights.capacity_fit * 0.2),
    );
  });

  it('scales by the weight total so scores stay between 0 and 100', () => {
    expect(scoreFor({ distance: 1 }, { ...ZERO, distance: 0.5 })).toBe(100);
  });

  it('returns 0 when every weight is 0', () => {
    expect(scoreFor({ distance: 1 }, ZERO)).toBe(0);
  });
});

describe('rankCandidates', () => {
  it('reorders eligible candidates when a weight changes', () => {
    const byDistance = rankCandidates([near, big], { ...ZERO, distance: 1 });
    const byCapacity = rankCandidates([near, big], { ...ZERO, capacity_fit: 1 });
    expect(byDistance.map((item) => item.landId)).toEqual(['near', 'big']);
    expect(byCapacity.map((item) => item.landId)).toEqual(['big', 'near']);
  });

  it('keeps blocked candidates last with score 0 for any weights', () => {
    for (const weights of [PROFILES.default.weights, { ...ZERO, capacity_fit: 1 }]) {
      const ranked = rankCandidates([blocked, near, big], weights);
      expect(ranked.at(-1)).toMatchObject({ landId: 'blocked', score: 0 });
    }
  });
});

describe('weightShare', () => {
  it('returns each weight as a share of the total', () => {
    expect(weightShare({ ...ZERO, distance: 1, risk: 3 }, 'risk')).toBe(0.75);
  });
});

describe('criteria without data', () => {
  const withData = new Set<WeightKey>(['distance', 'capacity_fit', 'risk']);
  const weights: Weights = {
    distance: 0.3,
    capacity_fit: 0.25,
    risk: 0.2,
    services: 0.15,
    legal_clean: 0.1,
  };

  it('lists weighted criteria that have no data', () => {
    expect(criteriaWithoutData(weights, withData)).toEqual(['services', 'legal_clean']);
    expect(criteriaWithoutData({ ...weights, services: 0 }, withData)).toEqual(['legal_clean']);
  });

  it('caps the reachable score to the share of criteria with data', () => {
    expect(maxReachableScore(weights, withData)).toBe(75);
    expect(maxReachableScore({ ...weights, services: 0, legal_clean: 0 }, withData)).toBe(100);
  });
});
