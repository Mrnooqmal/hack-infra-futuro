import { describe, expect, it } from 'vitest';
import { PROFILES } from '../map/ranking';
import type { CandidateView } from '../map/settlementModel';
import { buildDecisionRequest, type DecisionInput } from './decisionModel';

const candidate = (landId: string, eligible: boolean, distance: number): CandidateView => ({
  landId,
  rol: landId,
  title: landId,
  address: null,
  distanceText: '',
  capacityText: '',
  eligible,
  distanceM: 500,
  normalized: { distance, capacity_fit: 0.5, risk: 1 },
  reasonText: eligible ? null : 'No es eriazo',
  sourceIds: [`sii_mapas:${landId}`],
});

const input: DecisionInput = {
  settlementId: 'cnc2022-0000001',
  type: 'relocate',
  landId: 'near',
  justification: '  ',
  role: ' Encargado de suelo ',
  profile: 'default',
  weights: PROFILES.default.weights,
  candidates: [
    candidate('far', true, 0.1),
    candidate('blocked', false, 1),
    candidate('near', true, 1),
  ],
  rulesVersion: '0.2.0',
  settlementSourceIds: ['minvu_catastro:cnc2022-0000001'],
  decidedAt: '2026-12-06T10:00:00.000Z',
};

describe('buildDecisionRequest', () => {
  it('records the ranking, the chosen land and its robustness', () => {
    const request = buildDecisionRequest(input);
    expect(request.decision).toEqual({ type: 'relocate', land_id: 'near', justification: null });
    expect(request.ranking_snapshot.map((item) => [item.land_id, item.rank])).toEqual([
      ['near', 1],
      ['far', 2],
      ['blocked', 3],
    ]);
    expect(request.ranking_snapshot[2]?.score).toBe(0);
    expect(request.robustness).toEqual({ top_candidate_share: 1, simulations: 500 });
    expect(request.weights_deviate_from_default).toBe(false);
    expect(request.decided_by_role).toBe('Encargado de suelo');
    expect(request.source_ids).toEqual(['minvu_catastro:cnc2022-0000001', 'sii_mapas:near']);
  });

  it('flags weights that deviate from the base profile', () => {
    const request = buildDecisionRequest({
      ...input,
      profile: 'custom',
      weights: { ...PROFILES.default.weights, distance: 0.5 },
    });
    expect(request.weights_deviate_from_default).toBe(true);
  });

  it('drops the land when the decision is not a relocation', () => {
    const request = buildDecisionRequest({ ...input, type: 'defer' });
    expect(request.decision.land_id).toBeNull();
    expect(request.robustness.top_candidate_share).toBe(1);
  });

  it('records a zero share when the chosen land is not the top one', () => {
    const request = buildDecisionRequest({ ...input, landId: 'far' });
    expect(request.robustness.top_candidate_share).toBe(0);
  });
});
