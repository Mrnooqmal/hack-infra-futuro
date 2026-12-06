import type { Source } from '@hif/contracts';
import {
  EXCERPT_REQUIRED_SOURCE_TYPES,
  EXCERPT_SEPARATOR,
  MAX_EXCERPT_CHARS,
} from '../../constants/case-file-agent';

export type CapturedSource = Source;

export interface SourceRegistry {
  capture: (source: CapturedSource) => CapturedSource;
  find: (sourceId: string) => CapturedSource | undefined;
  all: () => CapturedSource[];
}

export const sourceIdFor = (type: Source['type'], reference: string): string =>
  `${type}:${reference}`;

export const requiresExcerpt = (type: Source['type']): boolean =>
  EXCERPT_REQUIRED_SOURCE_TYPES.includes(type);

const assertWellFormed = (source: CapturedSource): void => {
  if (!source.id.startsWith(`${source.type}:`)) {
    throw new Error(`Source id ${source.id} does not match its type ${source.type}`);
  }
};

export const clipExcerpt = (text: string | null): string | null =>
  text === null ? null : text.slice(0, MAX_EXCERPT_CHARS);

const fairShares = (lengths: number[], budget: number): number[] => {
  const shares = lengths.map(() => 0);
  let remaining = budget;
  const ordered = lengths
    .map((length, index) => ({ length, index }))
    .sort((a, b) => a.length - b.length);
  ordered.forEach(({ length, index }, position) => {
    const share = Math.min(length, Math.floor(remaining / (ordered.length - position)));
    shares[index] = share;
    remaining -= share;
  });
  return shares;
};

export const sharedExcerpt = (parts: string[]): string => {
  const budget = MAX_EXCERPT_CHARS - EXCERPT_SEPARATOR.length * Math.max(parts.length - 1, 0);
  const shares = fairShares(
    parts.map((part) => part.length),
    budget,
  );
  return parts.map((part, index) => part.slice(0, shares[index])).join(EXCERPT_SEPARATOR);
};

interface StoredSource {
  source: CapturedSource;
  parts: string[];
}

const withPart = (parts: string[], excerpt: string | null | undefined): string[] =>
  !excerpt?.trim() || parts.some((part) => part.includes(excerpt)) ? parts : [...parts, excerpt];

const stored = (current: StoredSource | undefined, next: CapturedSource): StoredSource => {
  const parts = withPart(current?.parts ?? [], next.excerpt);
  const excerpt = parts.length > 0 ? sharedExcerpt(parts) : (next.excerpt ?? null);
  return { source: { ...next, excerpt }, parts };
};

export const createSourceRegistry = (): SourceRegistry => {
  const sources = new Map<string, StoredSource>();
  return {
    capture: (source) => {
      assertWellFormed(source);
      const next = stored(sources.get(source.id), source);
      sources.set(source.id, next);
      return next.source;
    },
    find: (sourceId) => sources.get(sourceId)?.source,
    all: () => [...sources.values()].map(({ source }) => source),
  };
};
