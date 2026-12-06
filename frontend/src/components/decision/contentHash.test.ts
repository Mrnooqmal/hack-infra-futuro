import type { DecisionRecord } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { canonicalJson, contentHash, sha256Hex, verifyContentHash } from './contentHash';

const content: Omit<DecisionRecord, 'id' | 'content_hash'> = {
  settlement_id: 'cnc2022-0000001',
  decision: { type: 'relocate', land_id: '05109-9999-1', justification: null },
  profile: 'default',
  weights: { distance: 0.3, capacity_fit: 0.25, risk: 0.2, services: 0.15, legal_clean: 0.1 },
  ranking_snapshot: [{ land_id: '05109-9999-1', score: 75.5, rank: 1 }],
  robustness: { top_candidate_share: 0.82, simulations: 500 },
  rules_version: '0.1.0',
  decided_by_role: 'Encargado de suelo (ejemplo)',
  decided_at: '2026-12-05T21:00:00-03:00',
};

describe('canonicalJson', () => {
  it('sorts keys at every level and drops spaces', () => {
    expect(canonicalJson({ b: 1, a: { d: [2, { y: 1, x: 2 }], c: 'ñ' } })).toBe(
      '{"a":{"c":"ñ","d":[2,{"x":2,"y":1}]},"b":1}',
    );
  });

  it('writes numbers without trailing zeros', () => {
    expect(canonicalJson({ score: 75.5, share: 1.0, n: 500 })).toBe(
      '{"n":500,"score":75.5,"share":1}',
    );
  });
});

describe('sha256Hex', () => {
  it('matches the known digest of "abc"', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('verifyContentHash', () => {
  it('accepts an untouched record and rejects an altered one', async () => {
    const record: DecisionRecord = {
      ...content,
      id: 'decision-1',
      content_hash: await contentHash(content),
    };
    expect(await verifyContentHash(record)).toBe(true);
    const altered = { ...record, decision: { ...record.decision, land_id: '05109-9999-2' } };
    expect(await verifyContentHash(altered)).toBe(false);
  });

  it('does not depend on key order', async () => {
    const reordered = Object.fromEntries(Object.entries(content).reverse()) as typeof content;
    expect(await contentHash(reordered)).toBe(await contentHash(content));
  });
});
