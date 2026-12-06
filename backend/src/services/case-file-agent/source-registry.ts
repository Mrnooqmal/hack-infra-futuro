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

const mergedExcerpt = (current: string | null, next: string | null): string | null => {
  if (!current?.trim()) {
    return next;
  }
  if (!next?.trim() || current.includes(next)) {
    return current;
  }
  return clipExcerpt(`${current}${EXCERPT_SEPARATOR}${next}`);
};

const withExcerpt = (current: CapturedSource | undefined, next: CapturedSource): CapturedSource =>
  current
    ? { ...next, excerpt: mergedExcerpt(current.excerpt ?? null, next.excerpt ?? null) }
    : next;

export const createSourceRegistry = (): SourceRegistry => {
  const sources = new Map<string, CapturedSource>();
  return {
    capture: (source) => {
      assertWellFormed(source);
      const stored = withExcerpt(sources.get(source.id), source);
      sources.set(source.id, stored);
      return stored;
    },
    find: (sourceId) => sources.get(sourceId),
    all: () => [...sources.values()],
  };
};
