import { centroid } from '@turf/turf';
import type { Geometry } from 'geojson';
import { LEVEL_ORDER, RISK_SHARE_THRESHOLD } from '../constants/risks.ts';
import { areaM2, overlapping } from '../geo/overlap.ts';
import type { HazardLayer } from '../sources/hazards.ts';
import type { Risk } from '../types/settlement.ts';

type RiskLevel = Risk['level'];

const sharesByLevel = (geometry: Geometry, layer: HazardLayer): Map<RiskLevel, number> => {
  const total = areaM2(geometry) ?? 0;
  const shares = new Map<RiskLevel, number>();
  if (total <= 0) {
    return shares;
  }
  overlapping(geometry, layer.index, 0).forEach((match) =>
    shares.set(match.value, (shares.get(match.value) ?? 0) + match.overlapM2 / total),
  );
  return shares;
};

const isCovered = (geometry: Geometry, layer: HazardLayer): boolean => {
  if (!layer.coverage) {
    return true;
  }
  const [x, y] = centroid(geometry).geometry.coordinates as [number, number];
  const [minX, minY, maxX, maxY] = layer.coverage;
  return x >= minX && x <= maxX && y >= minY && y <= maxY;
};

const highestAbove = (shares: Map<RiskLevel, number>): RiskLevel | undefined =>
  [...LEVEL_ORDER].reverse().find((level) => (shares.get(level) ?? 0) >= RISK_SHARE_THRESHOLD);

const dominant = (shares: Map<RiskLevel, number>): RiskLevel | undefined =>
  [...shares.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

export const hazardLevel = (
  geometry: Geometry,
  layer: HazardLayer,
  levelWithoutHazard: RiskLevel,
): RiskLevel => {
  if (!isCovered(geometry, layer)) {
    return 'unknown';
  }
  const shares = sharesByLevel(geometry, layer);
  return highestAbove(shares) ?? dominant(shares) ?? levelWithoutHazard;
};
