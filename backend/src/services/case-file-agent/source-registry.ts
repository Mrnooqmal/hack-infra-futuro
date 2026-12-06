import type { Source } from '@hif/contracts';
import { EXCERPT_REQUIRED_SOURCE_TYPES } from '../../constants/case-file-agent';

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

const withExcerpt = (current: CapturedSource | undefined, next: CapturedSource): CapturedSource =>
  next.excerpt?.trim() || !current ? next : { ...next, excerpt: current.excerpt ?? null };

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
