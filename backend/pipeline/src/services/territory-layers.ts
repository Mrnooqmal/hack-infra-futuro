import type { Geometry } from 'geojson';
import {
  MISSING_DATA_SOURCE_ID,
  TSUNAMI_SOURCE_ID,
  UNAVAILABLE_RISK_TYPES,
} from '../constants/sources.ts';
import { MIN_OVERLAP_M2 } from '../constants/territory.ts';
import { overlapping, type IndexedGeometry } from '../geo/overlap.ts';
import type { PrcZone } from '../sources/prc.ts';
import type { PrcZoneRef, Risk } from '../types/settlement.ts';

export type CitedPrcZone = PrcZoneRef & { source_id: string };

export const prcSourceId = (communeCode: string, zone: string): string =>
  `prc:${communeCode}:${zone}`;

export const dominantZone = (
  geometry: Geometry,
  zones: IndexedGeometry<PrcZone>[],
): PrcZone | null => {
  const matches = overlapping(geometry, zones, 0).sort((a, b) => b.overlapM2 - a.overlapM2);
  return matches[0]?.value ?? null;
};

export const prcZoneRef = (zone: PrcZone | null, communeCode: string): CitedPrcZone | null =>
  zone
    ? {
        code: zone.code,
        residential_allowed: zone.residentialAllowed,
        source_id: prcSourceId(communeCode, zone.code),
      }
    : null;

export const risksOf = (geometry: Geometry, tsunamiAreas: IndexedGeometry<unknown>[]): Risk[] => [
  {
    type: 'tsunami',
    level: overlapping(geometry, tsunamiAreas, MIN_OVERLAP_M2).length > 0 ? 'high' : 'none',
    source_id: TSUNAMI_SOURCE_ID,
  },
  ...UNAVAILABLE_RISK_TYPES.map((type): Risk => ({
    type,
    level: 'unknown',
    source_id: MISSING_DATA_SOURCE_ID,
  })),
];
