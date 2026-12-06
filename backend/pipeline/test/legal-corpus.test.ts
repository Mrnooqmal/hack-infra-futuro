import { describe, expect, it } from 'vitest';
import type { AgentRun, Source } from '@hif/contracts';
import { legalCorpusConfig } from '../../src/config/legal-corpus.ts';
import { emptyCorpus } from '../../src/schemas/legal-corpus.ts';
import type { CromaLegalResearch } from '../../src/services/case-file-agent/legal-research-port.ts';
import type { CorpusStore } from '../../src/services/legal-corpus/corpus-store.ts';
import { importFromRuns } from '../src/services/legal-corpus-import.ts';
import { decidePlan, planQueries } from '../src/services/legal-corpus-plan.ts';
import { executePlan } from '../src/services/legal-corpus-run.ts';

const NOW = new Date('2026-12-06T12:00:00.000Z');

const settlements = [{ name: 'Campamento Ficticio', commune: 'Comuna Ficticia' }];

const config = {
  ...legalCorpusConfig,
  quota: { per_run_limit: 4, total_limit: 22, used_before_corpus: 0 },
  topics: {
    dictamenes: ['tema uno'],
    rulings: ['tema dos'],
    settlement_templates: { dictamenes: [], rulings: ['caso {name} {commune}'] },
  },
};

const neverCached = () => false;

describe('plan', () => {
  it('builds topics and settlement queries without duplicates', () => {
    const plan = planQueries(config, [...settlements, ...settlements]);
    expect(plan).toEqual([
      { kind: 'dictamen', query: 'tema uno' },
      { kind: 'ruling', query: 'tema dos' },
      { kind: 'ruling', query: 'caso Campamento Ficticio Comuna Ficticia' },
    ]);
  });

  it('counts units per uncached route without calling anything', () => {
    const decisions = decidePlan(
      planQueries(config, settlements),
      emptyCorpus(),
      config,
      neverCached,
    );
    expect(decisions.map((decision) => [decision.action, decision.units])).toEqual([
      ['run', 1],
      ['run', 2],
      ['over_quota', 2],
    ]);
  });

  it('spends nothing for cached routes', () => {
    const decisions = decidePlan(
      planQueries(config, settlements),
      emptyCorpus(),
      config,
      () => true,
    );
    expect(decisions.every((decision) => decision.units === 0 && decision.action === 'run')).toBe(
      true,
    );
  });

  it('honors the cumulative counter and skips searched queries', () => {
    const corpus = {
      ...emptyCorpus(21),
      searches: [
        {
          kind: 'dictamen' as const,
          query: 'TEMA UNO',
          retrieved_at: NOW.toISOString(),
          result_count: 0,
        },
      ],
    };
    const decisions = decidePlan(planQueries(config, settlements), corpus, config, neverCached);
    expect(decisions.map((decision) => decision.action)).toEqual([
      'already_searched',
      'over_quota',
      'over_quota',
    ]);
  });
});

describe('execution when Croma fails', () => {
  it.each(['dictamen', 'ruling'] as const)(
    'saves the spent quota for a %s search',
    async (kind) => {
      const failing = async () => {
        throw new Error('Croma down');
      };
      const live: CromaLegalResearch = {
        searchDictamenes: failing,
        searchRulings: failing,
        readArticle: failing,
      };
      const saves: number[] = [];
      const store: CorpusStore = {
        load: async () => emptyCorpus(),
        save: async (corpus) => {
          saves.push(corpus.live_queries_used);
        },
      };
      const decisions = [
        { kind, query: 'tema', action: 'run' as const, units: kind === 'ruling' ? 2 : 1 },
      ];
      await expect(
        executePlan(emptyCorpus(), decisions, { live, store, now: () => NOW }),
      ).rejects.toThrow('Croma down');
      expect(saves).toEqual([decisions[0]?.units]);
    },
  );
});

describe('execution with doubles', () => {
  it('searches only what the plan allows and saves after each query', async () => {
    const calls: string[] = [];
    const live: CromaLegalResearch = {
      searchDictamenes: async (query) => {
        calls.push(`dictamen:${query}`);
        return [
          {
            id: 'E1',
            number: 'E1',
            year: 2026,
            title: 'Dictamen E1/2026 de la Contraloría',
            date: null,
            url: null,
            text: 'texto',
          },
        ];
      },
      searchRulings: async (query) => {
        calls.push(`ruling:${query}`);
        return [];
      },
      readArticle: async () => {
        throw new Error('not used');
      },
    };
    const saves: number[] = [];
    const store: CorpusStore = {
      load: async () => emptyCorpus(),
      save: async (corpus) => {
        saves.push(corpus.live_queries_used);
      },
    };
    const decisions = decidePlan(
      planQueries(config, settlements),
      emptyCorpus(),
      config,
      neverCached,
    );
    const result = await executePlan(emptyCorpus(), decisions, { live, store, now: () => NOW });
    expect(calls).toEqual(['dictamen:tema uno', 'ruling:tema dos']);
    expect(saves).toEqual([1, 3]);
    expect(result.corpus.dictamenes).toHaveLength(1);
    expect(result.corpus.searches).toHaveLength(2);
    expect(result.outcomes.map((outcome) => outcome.results)).toEqual([1, 0, 0]);
  });
});

const source = (overrides: Partial<Source>): Source => ({
  id: 'x:1',
  type: 'web',
  title: 't',
  url: null,
  reference: null,
  excerpt: null,
  data_date: null,
  retrieved_at: '2026-12-06T04:18:28.570Z',
  ...overrides,
});

const run = (steps: Array<Partial<AgentRun['steps'][number]>>): AgentRun =>
  ({
    steps: steps.map((step, index) => ({
      order: index + 1,
      at: '2026-12-06T04:18:30.000Z',
      kind: 'tool_call',
      summary: '',
      tool: null,
      input: null,
      source_ids: [],
      result: 'ok',
      ...step,
    })),
  }) as AgentRun;

describe('import from existing runs', () => {
  const sources = [
    source({
      id: 'contraloria_dictamen:000E310N25',
      type: 'contraloria_dictamen',
      reference: 'E310/2025',
      excerpt: 'Texto depurado de [destinatario].',
      data_date: '2025-01-02',
      url: 'https://example.test/dictamen',
    }),
    source({
      id: 'contraloria_dictamen:00E310N25',
      type: 'contraloria_dictamen',
      reference: 'E310/2025',
      excerpt: 'Texto depurado de [destinatario].',
    }),
    source({
      id: 'court_ruling:c-a-de-valparaiso:1290-2025',
      type: 'court_ruling',
      reference: 'C.A. de Valparaiso rol 1290-2025',
      excerpt: 'Recurso: Protección. Resultado: RECHAZADA.',
    }),
  ];
  const runs = [
    run([
      {
        tool: 'buscar_dictamenes',
        input: { consulta: 'plan regulador' },
        source_ids: ['contraloria_dictamen:000E310N25', 'contraloria_dictamen:00E310N25'],
      },
      {
        tool: 'buscar_fallos',
        input: { consulta: 'desalojo' },
        source_ids: ['court_ruling:c-a-de-valparaiso:1290-2025'],
      },
      {
        tool: 'entregar_ficha',
        input: { order: 1 },
        source_ids: ['contraloria_dictamen:000E310N25'],
      },
    ]),
  ];

  it('rebuilds hits with topic and date, merging repeated dictamenes', () => {
    const corpus = importFromRuns(emptyCorpus(16), runs, sources);
    expect(corpus.dictamenes).toHaveLength(1);
    expect(corpus.dictamenes[0]).toMatchObject({
      topic: 'plan regulador',
      retrieved_at: '2026-12-06T04:18:28.570Z',
      hit: { number: 'E310', year: 2025, title: 'Dictamen E310/2025 de la Contraloría' },
    });
    expect(corpus.rulings[0]?.hit).toMatchObject({ court: 'C.A. de Valparaiso', rol: '1290-2025' });
    expect(corpus.searches.map((search) => search.kind)).toEqual(['dictamen', 'ruling']);
    expect(corpus.live_queries_used).toBe(16);
  });

  it('is idempotent', () => {
    const once = importFromRuns(emptyCorpus(), runs, sources);
    expect(importFromRuns(once, runs, sources)).toEqual(once);
  });
});
