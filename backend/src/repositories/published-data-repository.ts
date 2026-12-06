import type { Evaluation, Land, Settlement, Source } from '@hif/contracts';
import { PUBLISHED_FILES } from '../constants/reports';
import type { ObjectStore } from './object-store';

export interface PublishedData {
  settlements: () => Promise<Settlement[]>;
  lands: () => Promise<Land[]>;
  evaluations: () => Promise<Evaluation[]>;
  sources: () => Promise<Source[]>;
}

interface FeatureCollection<Properties> {
  features: Array<{ properties: Properties }>;
}

export interface PublishedDataOptions {
  store: ObjectStore;
  prefix: string;
}

export const createPublishedData = ({ store, prefix }: PublishedDataOptions): PublishedData => {
  const read = async <Value>(file: string): Promise<Value> => {
    const value = await store.getJson(`${prefix}${file}`);
    if (value === null) {
      throw new Error(`Published file ${prefix}${file} is missing`);
    }
    return value as Value;
  };
  const features = async <Properties>(file: string): Promise<Properties[]> =>
    (await read<FeatureCollection<Properties>>(file)).features.map((feature) => feature.properties);
  return {
    settlements: () => features<Settlement>(PUBLISHED_FILES.settlements),
    lands: () => features<Land>(PUBLISHED_FILES.lands),
    evaluations: () => read<Evaluation[]>(PUBLISHED_FILES.evaluations),
    sources: () => read<Source[]>(PUBLISHED_FILES.sources),
  };
};
