import { CROMA_LEGAL_ROUTES } from '../../constants/croma-legal';
import { SUPREME_COURT_PATTERN } from '../../constants/legal-corpus';
import type { LegalCorpus, SearchKind, SearchRecord } from '../../schemas/legal-corpus';
import type { DictamenHit, RulingHit } from '../case-file-agent/legal-research-port';
import { dictamenKey, rulingKey } from './corpus-search';
import { normalizeText } from './text-match';

export interface RecordedResults {
  query: string;
  retrievedAt: string;
}

export const rulingRoute = (hit: RulingHit): string =>
  SUPREME_COURT_PATTERN.test(hit.court)
    ? CROMA_LEGAL_ROUTES.supremeCourtSearch
    : CROMA_LEGAL_ROUTES.appealsCourtSearch;

const appendNew = <Entry extends { hit: Hit }, Hit>(
  current: Entry[],
  incoming: Entry[],
  keyOf: (hit: Hit) => string,
): Entry[] => {
  const known = new Set(current.map((entry) => keyOf(entry.hit)));
  const fresh = incoming.filter((entry) => {
    const key = keyOf(entry.hit);
    return !known.has(key) && known.add(key);
  });
  return [...current, ...fresh];
};

export const addDictamenes = (
  corpus: LegalCorpus,
  hits: DictamenHit[],
  { query, retrievedAt }: RecordedResults,
): LegalCorpus => ({
  ...corpus,
  dictamenes: appendNew(
    corpus.dictamenes,
    hits.map((hit) => ({
      topic: query,
      route: CROMA_LEGAL_ROUTES.dictamenesSearch,
      retrieved_at: retrievedAt,
      hit,
    })),
    dictamenKey,
  ),
});

export const addRulings = (
  corpus: LegalCorpus,
  hits: RulingHit[],
  { query, retrievedAt }: RecordedResults,
): LegalCorpus => ({
  ...corpus,
  rulings: appendNew(
    corpus.rulings,
    hits.map((hit) => ({
      topic: query,
      route: rulingRoute(hit),
      retrieved_at: retrievedAt,
      hit,
    })),
    rulingKey,
  ),
});

export const spendQueries = (corpus: LegalCorpus, units: number): LegalCorpus => ({
  ...corpus,
  live_queries_used: corpus.live_queries_used + units,
});

export const wasSearched = (corpus: LegalCorpus, kind: SearchKind, query: string): boolean =>
  corpus.searches.some(
    (search) => search.kind === kind && normalizeText(search.query) === normalizeText(query),
  );

export const recordSearch = (
  corpus: LegalCorpus,
  kind: SearchKind,
  { query, retrievedAt }: RecordedResults,
  resultCount: number,
): LegalCorpus => ({
  ...corpus,
  searches: [
    ...corpus.searches,
    { kind, query, retrieved_at: retrievedAt, result_count: resultCount },
  ],
});

const searchKey = (search: SearchRecord): string => `${search.kind}|${normalizeText(search.query)}`;

const unionSearches = (current: SearchRecord[], incoming: SearchRecord[]): SearchRecord[] => {
  const known = new Set(current.map(searchKey));
  return [
    ...current,
    ...incoming.filter((search) => !known.has(searchKey(search)) && known.add(searchKey(search))),
  ];
};

export const mergeCorpora = (remote: LegalCorpus, local: LegalCorpus): LegalCorpus => ({
  ...remote,
  live_queries_used: Math.max(remote.live_queries_used, local.live_queries_used),
  searches: unionSearches(remote.searches, local.searches),
  dictamenes: appendNew(remote.dictamenes, local.dictamenes, dictamenKey),
  rulings: appendNew(remote.rulings, local.rulings, rulingKey),
});
