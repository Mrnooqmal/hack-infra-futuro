import { legalCorpusConfig, type LegalCorpusConfig } from '../../src/config/legal-corpus';
import { emptyCorpus, type LegalCorpus } from '../../src/schemas/legal-corpus';
import type {
  CromaLegalResearch,
  DictamenHit,
  RulingHit,
} from '../../src/services/case-file-agent/legal-research-port';
import type { CorpusStore } from '../../src/services/legal-corpus/corpus-store';

export const NOW = new Date('2026-12-06T12:00:00.000Z');

export const testConfig: LegalCorpusConfig = {
  ...legalCorpusConfig,
  search: {
    max_results: 3,
    min_corpus_results: 2,
    min_match_ratio: 0.5,
    min_token_length: 3,
    stem_length: 6,
  },
  quota: { per_run_limit: 3, total_limit: 5, used_before_corpus: 0 },
};

export const dictamenHit = (id: string, text: string, number = id): DictamenHit => ({
  id,
  number,
  year: 2026,
  title: `Dictamen ${number}/2026 de la Contraloría`,
  date: '2026-01-15',
  url: null,
  text,
});

export const rulingHit = (rol: string, text: string, court = 'C.A. de Valparaíso'): RulingHit => ({
  court,
  rol,
  title: `Fallo de ${court}, rol ${rol}`,
  date: '2025-06-01',
  url: null,
  text,
});

export const memoryStore = (initial: LegalCorpus = emptyCorpus()) => {
  const saved: LegalCorpus[] = [];
  const store: CorpusStore = {
    load: async () => initial,
    save: async (corpus) => {
      saved.push(corpus);
    },
  };
  return { store, saved };
};

export const countingLive = (
  dictamenes: DictamenHit[],
  rulings: RulingHit[],
): { live: CromaLegalResearch; calls: string[] } => {
  const calls: string[] = [];
  return {
    calls,
    live: {
      searchDictamenes: async (query) => {
        calls.push(`dictamen:${query}`);
        return dictamenes;
      },
      searchRulings: async (query) => {
        calls.push(`ruling:${query}`);
        return rulings;
      },
      readArticle: async () => {
        throw new Error('not used');
      },
    },
  };
};
