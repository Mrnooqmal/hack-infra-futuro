import { indexGeometries, type IndexedGeometry } from '../geo/overlap.ts';
import { readRawGeoJson } from './raw-files.ts';

interface TsunamiProperties {
  comuna: string;
  sector: string;
}

export const TSUNAMI_SOURCE = 'senapred_tsunami_valparaiso';

export const loadTsunamiAreas = (): IndexedGeometry<TsunamiProperties>[] =>
  indexGeometries(
    readRawGeoJson<TsunamiProperties>(TSUNAMI_SOURCE).features.map((f) => ({
      value: f.properties,
      geometry: f.geometry,
    })),
  );
