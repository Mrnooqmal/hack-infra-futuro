import { describe, expect, it } from 'vitest';
import { emptyCorpus, type LegalCorpus } from '../../src/schemas/legal-corpus';
import { addDictamenes } from '../../src/services/legal-corpus/corpus-entries';
import { createCorpusBackedLegalResearch } from '../../src/services/legal-corpus/corpus-backed-research';
import { createLiveQuota } from '../../src/services/legal-corpus/live-quota';
import { countingLive, dictamenHit, memoryStore, NOW, rulingHit, testConfig } from './fixtures';

const recorded = { query: 'terreno fiscal vivienda', retrievedAt: NOW.toISOString() };

const seeded = (): LegalCorpus =>
  addDictamenes(
    emptyCorpus(),
    [dictamenHit('A1', 'terreno fiscal vivienda'), dictamenHit('A2', 'terreno fiscal vivienda')],
    recorded,
  );

const build = (options: {
  corpus?: LegalCorpus;
  live?: ReturnType<typeof countingLive>;
  quota?: ReturnType<typeof createLiveQuota>;
}) => {
  const memory = memoryStore();
  const live = options.live ?? countingLive([], []);
  const events: string[] = [];
  const research = createCorpusBackedLegalResearch({
    corpus: options.corpus ?? emptyCorpus(),
    live: live.live,
    store: memory.store,
    quota: options.quota ?? createLiveQuota(testConfig.quota),
    config: testConfig,
    now: () => NOW,
    onEvent: (event) => events.push(event.event),
  });
  return { research, live, memory, events };
};

describe('corpus backed legal research', () => {
  it('answers from the corpus without calling live when results are enough', async () => {
    const { research, live } = build({ corpus: seeded() });
    const hits = await research.searchDictamenes('Terrenos fiscales vivienda');
    expect(hits.map((hit) => hit.id)).toEqual(['A1', 'A2']);
    expect(live.calls).toEqual([]);
  });

  it('falls back to live below the threshold and stores new results', async () => {
    const live = countingLive([dictamenHit('N1', 'destinación fiscal')], []);
    const { research, memory } = build({ live });
    const hits = await research.searchDictamenes('destinacion fiscal');
    expect(hits.map((hit) => hit.id)).toEqual(['N1']);
    const stored = memory.saved.at(-1);
    expect(stored?.dictamenes).toHaveLength(1);
    expect(stored?.dictamenes[0]).toMatchObject({
      topic: 'destinacion fiscal',
      route: '/cl/contraloria-cl/dictamenes-search/v1',
      retrieved_at: NOW.toISOString(),
    });
    expect(stored?.live_queries_used).toBe(1);
  });

  it('does not duplicate entries that the corpus already has', async () => {
    const live = countingLive([dictamenHit('A1', 'terreno fiscal vivienda')], []);
    const { research, memory } = build({ corpus: seeded(), live });
    await research.searchDictamenes('uso residencial plan regulador');
    expect(memory.saved.at(-1)?.dictamenes).toHaveLength(2);
  });

  it('does not repeat a query that was already searched live', async () => {
    const live = countingLive([], []);
    const { research } = build({ live });
    await research.searchDictamenes('tema sin resultados');
    await research.searchDictamenes('Tema sin resultados');
    expect(live.calls).toHaveLength(1);
  });

  it('charges the rulings search for both courts', async () => {
    const live = countingLive([], [rulingHit('1-2025', 'desalojo')]);
    const { research, memory } = build({ live });
    await research.searchRulings('desalojo campamento');
    expect(memory.saved.at(-1)?.live_queries_used).toBe(2);
    expect(memory.saved.at(-1)?.rulings[0]?.route).toBe('/cl/pjud/appeals-court-rulings-search/v1');
  });

  it('stops at the per run limit without calling live', async () => {
    const live = countingLive([], []);
    const { research, events } = build({ live });
    await research.searchRulings('primera consulta');
    await research.searchDictamenes('segunda consulta');
    const hits = await research.searchDictamenes('tercera consulta');
    expect(hits).toEqual([]);
    expect(live.calls).toHaveLength(2);
    expect(events).toEqual(['legal_corpus_quota_exhausted']);
  });

  it('stops at the cumulative limit stored in the corpus', async () => {
    const live = countingLive([], []);
    const { research, events } = build({ corpus: emptyCorpus(5), live });
    expect(await research.searchDictamenes('consulta nueva')).toEqual([]);
    expect(live.calls).toEqual([]);
    expect(events).toEqual(['legal_corpus_quota_exhausted']);
  });

  it('still returns corpus results when the quota is exhausted', async () => {
    const corpus = { ...seeded(), live_queries_used: 5 };
    const live = countingLive([], []);
    const { research } = build({ corpus: addDictamenes(corpus, [], recorded), live });
    const hits = await research.searchDictamenes('terreno fiscal vivienda uso');
    expect(hits.length).toBeGreaterThan(0);
    expect(live.calls).toEqual([]);
  });

  it('records the spent quota even when the live search fails', async () => {
    const memory = memoryStore();
    const research = createCorpusBackedLegalResearch({
      corpus: emptyCorpus(),
      live: {
        ...countingLive([], []).live,
        searchDictamenes: async () => {
          throw new Error('Croma down');
        },
      },
      store: memory.store,
      quota: createLiveQuota(testConfig.quota),
      config: testConfig,
      onEvent: () => undefined,
    });
    await expect(research.searchDictamenes('consulta')).rejects.toThrow('Croma down');
    expect(memory.saved.at(-1)?.live_queries_used).toBe(1);
  });

  it('keeps answering when saving the corpus fails', async () => {
    const live = countingLive([dictamenHit('N1', 'destinación fiscal')], []);
    const events: string[] = [];
    const research = createCorpusBackedLegalResearch({
      corpus: emptyCorpus(),
      live: live.live,
      store: {
        load: async () => emptyCorpus(),
        save: async () => {
          throw new Error('disk full');
        },
      },
      quota: createLiveQuota(testConfig.quota),
      config: testConfig,
      onEvent: (event) => events.push(event.event),
    });
    expect(await research.searchDictamenes('destinacion fiscal')).toHaveLength(1);
    expect(events).toEqual(['legal_corpus_save_failed']);
  });

  it.each(['', '   ', '?! ... --', 'de los las del para'])(
    'ignores the query %j without live calls, quota or records',
    async (query) => {
      const live = countingLive([dictamenHit('N1', 'texto')], []);
      const { research, memory } = build({ live });
      expect(await research.searchDictamenes(query)).toEqual([]);
      expect(await research.searchRulings(query)).toEqual([]);
      expect(live.calls).toEqual([]);
      expect(memory.saved).toEqual([]);
    },
  );
});
