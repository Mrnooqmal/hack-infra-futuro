import { area, bbox, featureCollection, feature, intersect } from '@turf/turf';
import type { Geometry, MultiPolygon, Polygon } from 'geojson';

type Areal = Polygon | MultiPolygon;
type BBox = [number, number, number, number];

const isAreal = (geometry: Geometry): geometry is Areal =>
  geometry.type === 'Polygon' || geometry.type === 'MultiPolygon';

const boxesTouch = (a: BBox, b: BBox): boolean =>
  a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

export interface IndexedGeometry<T> {
  value: T;
  geometry: Areal;
  box: BBox;
}

export const indexGeometries = <T>(
  items: { value: T; geometry: Geometry | null }[],
): IndexedGeometry<T>[] =>
  items
    .filter((item): item is { value: T; geometry: Areal } =>
      Boolean(item.geometry && isAreal(item.geometry)),
    )
    .map((item) => ({ ...item, box: bbox(item.geometry) as BBox }));

export const areaM2 = (geometry: Geometry): number | null =>
  isAreal(geometry) ? area(geometry) : null;

export const overlapM2 = (a: Areal, b: Areal): number => {
  const shared = intersect(featureCollection([feature(a), feature(b)]));
  return shared ? area(shared) : 0;
};

export const overlapping = <T>(
  geometry: Geometry,
  index: IndexedGeometry<T>[],
  minOverlapM2: number,
): { value: T; overlapM2: number }[] => {
  if (!isAreal(geometry)) {
    return [];
  }
  const box = bbox(geometry) as BBox;
  return index
    .filter((item) => boxesTouch(box, item.box))
    .map((item) => ({ value: item.value, overlapM2: overlapM2(geometry, item.geometry) }))
    .filter((match) => match.overlapM2 >= minOverlapM2);
};
