import { distance, point } from '@turf/turf';
import type { Geometry, Position } from 'geojson';

const EARTH_RADIUS_M = 6378137;

export type MercatorPoint = [number, number];

export const mercatorToLonLat = ([x, y]: MercatorPoint): [number, number] => [
  (x / EARTH_RADIUS_M) * (180 / Math.PI),
  (Math.atan(Math.exp(y / EARTH_RADIUS_M)) * 2 - Math.PI / 2) * (180 / Math.PI),
];

const collectPositions = (coordinates: unknown, out: Position[]): Position[] => {
  if (Array.isArray(coordinates) && typeof coordinates[0] === 'number') {
    out.push(coordinates as Position);
    return out;
  }
  if (Array.isArray(coordinates)) {
    coordinates.forEach((child) => collectPositions(child, out));
  }
  return out;
};

export const bboxCenter = (geometry: Geometry): MercatorPoint | null => {
  if (!('coordinates' in geometry)) {
    return null;
  }
  const positions = collectPositions(geometry.coordinates, []);
  if (positions.length === 0) {
    return null;
  }
  const xs = positions.map((p) => p[0] as number);
  const ys = positions.map((p) => p[1] as number);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

export const metersBetween = (a: MercatorPoint, b: MercatorPoint): number =>
  distance(point(mercatorToLonLat(a)), point(mercatorToLonLat(b)), { units: 'meters' });
