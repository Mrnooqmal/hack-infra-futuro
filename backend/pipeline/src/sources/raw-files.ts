import { readFileSync } from 'node:fs';
import type { FeatureCollection, Geometry } from 'geojson';
import { configPath, dataPath, RAW_DIR } from '../constants/paths.ts';

export interface DataSource {
  url: string;
  file: string;
  title?: string;
  page_url?: string;
  data_date?: string | null;
  excerpt?: string;
  page_size?: number;
  coverage_bbox?: [number, number, number, number];
}

export const dataSources = (): Record<string, DataSource> =>
  JSON.parse(readFileSync(configPath('data-sources.json'), 'utf-8')) as Record<string, DataSource>;

export const rawFilePath = (sourceName: string): string => {
  const source = dataSources()[sourceName];
  if (!source) {
    throw new Error(`Unknown data source: ${sourceName}`);
  }
  return dataPath(...RAW_DIR, source.file);
};

export const readRawGeoJson = <P>(sourceName: string): FeatureCollection<Geometry | null, P> =>
  JSON.parse(readFileSync(rawFilePath(sourceName), 'utf-8')) as FeatureCollection<
    Geometry | null,
    P
  >;
