import { featureCollection, feature, union } from '@turf/turf';
import type { Geometry, MultiPolygon, Polygon } from 'geojson';

type Areal = Polygon | MultiPolygon;

export const unionGeometries = (geometries: Geometry[]): Geometry => {
  const areal = geometries.filter(
    (g): g is Areal => g.type === 'Polygon' || g.type === 'MultiPolygon',
  );
  if (areal.length < 2) {
    return geometries[0] as Geometry;
  }
  const merged = union(featureCollection(areal.map((g) => feature(g))));
  return merged ? merged.geometry : (geometries[0] as Geometry);
};
