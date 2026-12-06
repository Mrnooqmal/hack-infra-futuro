import type { Geometry, Polygon } from 'geojson';
import { indexGeometries, type IndexedGeometry } from '../geo/overlap.ts';
import type { Risk } from '../types/settlement.ts';
import { dataSources, readRawGeoJson } from './raw-files.ts';

type RiskLevel = Risk['level'];
type BBox = [number, number, number, number];

export interface HazardLayer {
  index: IndexedGeometry<RiskLevel>[];
  coverage: BBox | null;
}

const explode = (geometry: Geometry | null): Polygon[] => {
  if (geometry?.type === 'Polygon') {
    return [geometry];
  }
  if (geometry?.type === 'MultiPolygon') {
    return geometry.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }));
  }
  return [];
};

export const loadHazardLayer = (
  sourceName: string,
  levelField: string,
  levels: Record<string, RiskLevel>,
): HazardLayer => {
  const features = readRawGeoJson<Record<string, string>>(sourceName).features;
  const parts = features.flatMap((f) => {
    const level = levels[f.properties[levelField] ?? ''];
    return level ? explode(f.geometry).map((geometry) => ({ value: level, geometry })) : [];
  });
  return {
    index: indexGeometries(parts),
    coverage: dataSources()[sourceName]?.coverage_bbox ?? null,
  };
};
