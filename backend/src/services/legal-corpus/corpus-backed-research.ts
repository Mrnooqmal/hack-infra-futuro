import type { LegalCorpusConfig } from '../../config/legal-corpus';
import { LEGAL_CORPUS_EVENTS, SEARCH_ROUTES } from '../../constants/legal-corpus';
import type { LegalCorpus, SearchKind } from '../../schemas/legal-corpus';
import type { CromaLegalResearch } from '../case-file-agent/legal-research-port';
import {
  addDictamenes,
  addRulings,
  recordSearch,
  spendQueries,
  wasSearched,
  type RecordedResults,
} from './corpus-entries';
import {
  dictamenKey,
  rulingKey,
  searchDictamenEntries,
  searchRulingEntries,
} from './corpus-search';
import { stemSet } from './text-match';
import type { CorpusStore } from './corpus-store';
import type { LiveQuota } from './live-quota';

export interface CorpusEvent {
  event: (typeof LEGAL_CORPUS_EVENTS)[keyof typeof LEGAL_CORPUS_EVENTS];
  kind: SearchKind;
}

export interface CorpusBackedOptions {
  corpus: LegalCorpus;
  live: CromaLegalResearch;
  store: CorpusStore;
  quota: LiveQuota;
  config: LegalCorpusConfig;
  now?: () => Date;
  onEvent?: (event: CorpusEvent) => void;
}

interface SearchSpec<Hit> {
  kind: SearchKind;
  cost: number;
  keyOf: (hit: Hit) => string;
  fromCorpus: (corpus: LegalCorpus, query: string) => Hit[];
  fromLive: (query: string) => Promise<Hit[]>;
  add: (corpus: LegalCorpus, hits: Hit[], recorded: RecordedResults) => LegalCorpus;
}

const logEvent = (event: CorpusEvent): void => console.warn(JSON.stringify(event));

const mergeHits = <Hit>(
  liveHits: Hit[],
  corpusHits: Hit[],
  keyOf: (hit: Hit) => string,
  limit: number,
): Hit[] => {
  const byKey = new Map<string, Hit>();
  [...liveHits, ...corpusHits].forEach(
    (hit) => byKey.has(keyOf(hit)) || byKey.set(keyOf(hit), hit),
  );
  return [...byKey.values()].slice(0, limit);
};

export const createCorpusBackedLegalResearch = (
  options: CorpusBackedOptions,
): CromaLegalResearch => {
  const { live, store, quota, config } = options;
  const now = options.now ?? (() => new Date());
  const onEvent = options.onEvent ?? logEvent;
  let corpus = options.corpus;

  const persist = async (kind: SearchKind): Promise<void> => {
    try {
      await store.save(corpus);
    } catch {
      onEvent({ event: LEGAL_CORPUS_EVENTS.saveFailed, kind });
    }
  };

  const search = async <Hit>(spec: SearchSpec<Hit>, query: string): Promise<Hit[]> => {
    if (stemSet(query, config.search).size === 0) {
      return [];
    }
    const found = spec.fromCorpus(corpus, query);
    if (found.length >= config.search.min_corpus_results || wasSearched(corpus, spec.kind, query)) {
      return found;
    }
    if (!quota.tryAcquire(spec.cost, corpus.live_queries_used)) {
      onEvent({ event: LEGAL_CORPUS_EVENTS.quotaExhausted, kind: spec.kind });
      return found;
    }
    corpus = spendQueries(corpus, spec.cost);
    const liveHits = await spec.fromLive(query).catch(async (error: unknown) => {
      await persist(spec.kind);
      throw error;
    });
    const recorded = { query, retrievedAt: now().toISOString() };
    corpus = recordSearch(
      spec.add(corpus, liveHits, recorded),
      spec.kind,
      recorded,
      liveHits.length,
    );
    await persist(spec.kind);
    return mergeHits(liveHits, found, spec.keyOf, config.search.max_results);
  };

  const dictamenSpec = {
    kind: 'dictamen',
    cost: SEARCH_ROUTES.dictamen.length,
    keyOf: dictamenKey,
    fromCorpus: (current: LegalCorpus, query: string) =>
      searchDictamenEntries(current.dictamenes, query, config.search),
    fromLive: live.searchDictamenes,
    add: addDictamenes,
  } as const;

  const rulingSpec = {
    kind: 'ruling',
    cost: SEARCH_ROUTES.ruling.length,
    keyOf: rulingKey,
    fromCorpus: (current: LegalCorpus, query: string) =>
      searchRulingEntries(current.rulings, query, config.search),
    fromLive: live.searchRulings,
    add: addRulings,
  } as const;

  return {
    searchDictamenes: (query) => search(dictamenSpec, query),
    searchRulings: (query) => search(rulingSpec, query),
    readArticle: live.readArticle,
  };
};
