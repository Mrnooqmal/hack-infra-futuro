import type { DictamenHit, RulingHit } from '../case-file-agent/legal-research-port';
import type { LegalCorpusConfig } from '../../config/legal-corpus';
import type { DictamenEntry, RulingEntry } from '../../schemas/legal-corpus';
import { normalizeText, stemSet } from './text-match';

type SearchConfig = LegalCorpusConfig['search'];

interface Candidate<Hit> {
  hit: Hit;
  key: string;
  haystack: string;
}

interface Scored<Hit> {
  hit: Hit;
  key: string;
  score: number;
}

const compareScored = <Hit>(a: Scored<Hit>, b: Scored<Hit>): number => {
  if (a.score !== b.score) {
    return b.score - a.score;
  }
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
};

const rank = <Hit>(candidates: Candidate<Hit>[], query: string, config: SearchConfig): Hit[] => {
  const wanted = stemSet(query, config);
  if (wanted.size === 0) {
    return [];
  }
  return candidates
    .map(({ hit, key, haystack }) => {
      const available = stemSet(haystack, config);
      return { hit, key, score: [...wanted].filter((stem) => available.has(stem)).length };
    })
    .filter(({ score }) => score > 0 && score / wanted.size >= config.min_match_ratio)
    .sort(compareScored)
    .slice(0, config.max_results)
    .map(({ hit }) => hit);
};

export const dictamenKey = (hit: DictamenHit): string => `${hit.number.toUpperCase()}|${hit.year}`;

export const rulingKey = (hit: RulingHit): string => `${normalizeText(hit.court)}|${hit.rol}`;

const haystackOf = (topic: string, hit: { title: string; text: string | null }): string =>
  `${topic} ${hit.title} ${hit.text ?? ''}`;

export const searchDictamenEntries = (
  entries: DictamenEntry[],
  query: string,
  config: SearchConfig,
): DictamenHit[] =>
  rank(
    entries.map(({ hit, topic }) => ({
      hit,
      key: dictamenKey(hit),
      haystack: haystackOf(topic, hit),
    })),
    query,
    config,
  );

export const searchRulingEntries = (
  entries: RulingEntry[],
  query: string,
  config: SearchConfig,
): RulingHit[] =>
  rank(
    entries.map(({ hit, topic }) => ({
      hit,
      key: rulingKey(hit),
      haystack: haystackOf(topic, hit),
    })),
    query,
    config,
  );
