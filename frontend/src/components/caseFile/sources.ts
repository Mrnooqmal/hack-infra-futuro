import type { Source } from '@hif/contracts';
import { createContext, useContext } from 'react';

export type SourceEntry = { n: number; source: Source };

export type SourceLookup = {
  get: (id: string) => SourceEntry | undefined;
  show: (id: string) => void;
};

export const sourceAnchorId = (id: string) => `source-${id.replace(/[^a-zA-Z0-9-]/g, '-')}`;

export const buildSourceIndex = (sources: Source[]) =>
  new Map(sources.map((source, index) => [source.id, { n: index + 1, source }]));

export const SourceContext = createContext<SourceLookup>({
  get: () => undefined,
  show: () => undefined,
});

export const useSources = () => useContext(SourceContext);
