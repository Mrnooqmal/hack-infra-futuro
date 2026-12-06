import { describe, expect, it } from 'vitest';
import {
  legalCorpusConfig,
  loadCorpusObjectConfig,
  parseLegalCorpusConfig,
} from '../../src/config/legal-corpus';
import { emptyCorpus, parseCorpus } from '../../src/schemas/legal-corpus';
import { createLiveQuota } from '../../src/services/legal-corpus/live-quota';

describe('corpus schema', () => {
  it('accepts an empty corpus', () => {
    expect(parseCorpus(emptyCorpus())).toEqual(emptyCorpus());
  });

  it('rejects a wrong version, a negative counter and a bad date', () => {
    expect(() => parseCorpus({ ...emptyCorpus(), version: 2 })).toThrow();
    expect(() => parseCorpus({ ...emptyCorpus(), live_queries_used: -1 })).toThrow();
    const entry = {
      topic: 't',
      route: '/r',
      retrieved_at: 'ayer',
      hit: { id: 'a', number: 'a', year: 2026, title: 't', date: null, url: null, text: null },
    };
    expect(() => parseCorpus({ ...emptyCorpus(), dictamenes: [entry] })).toThrow();
  });
});

describe('legal corpus config', () => {
  it('loads the versioned configuration file', () => {
    expect(legalCorpusConfig.quota.total_limit).toBeGreaterThan(0);
  });

  it('rejects a threshold above the result limit', () => {
    const search = { ...legalCorpusConfig.search, min_corpus_results: 99 };
    expect(() => parseLegalCorpusConfig({ ...legalCorpusConfig, search })).toThrow();
  });

  it('rejects unknown keys at any level', () => {
    expect(() => parseLegalCorpusConfig({ ...legalCorpusConfig, extra: 1 })).toThrow();
    const quota = { ...legalCorpusConfig.quota, extra: 1 };
    expect(() => parseLegalCorpusConfig({ ...legalCorpusConfig, quota })).toThrow();
  });

  it('names the missing environment variables', () => {
    expect(() => loadCorpusObjectConfig({})).toThrow(
      /LEGAL_CORPUS_BUCKET, LEGAL_CORPUS_OBJECT_KEY/,
    );
    expect(
      loadCorpusObjectConfig({ LEGAL_CORPUS_BUCKET: 'b', LEGAL_CORPUS_OBJECT_KEY: 'k' }),
    ).toEqual({
      bucket: 'b',
      key: 'k',
    });
  });
});

describe('live quota', () => {
  it('enforces the run and the total limits', () => {
    const quota = createLiveQuota({ per_run_limit: 3, total_limit: 10 });
    expect(quota.tryAcquire(2, 0)).toBe(true);
    expect(quota.tryAcquire(2, 2)).toBe(false);
    expect(quota.tryAcquire(1, 9)).toBe(true);
    expect(quota.tryAcquire(1, 10)).toBe(false);
    expect(quota.usedInRun()).toBe(3);
  });
});
