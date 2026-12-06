import type { Geometry } from 'geojson';
import {
  MISSING_DATA_SOURCE_ID,
  TSUNAMI_SOURCE_ID,
  UNAVAILABLE_RISK_TYPES,
} from '../constants/sources.ts';
import {
  LANDSLIDE_LEVEL_FIELD,
  LANDSLIDE_LEVEL_WITHOUT_HAZARD,
  LANDSLIDE_LEVELS,
  LANDSLIDE_SOURCE,
  LANDSLIDE_SOURCE_ID,
  WILDFIRE_LEVEL_FIELD,
  WILDFIRE_LEVELS,
  WILDFIRE_SOURCE,
  WILDFIRE_SOURCE_ID,
} from '../constants/risks.ts';
import { MIN_OVERLAP_M2 } from '../constants/territory.ts';
import { overlapping, type IndexedGeometry } from '../geo/overlap.ts';
import { loadHazardLayer, type HazardLayer } from '../sources/hazards.ts';
import { PRC_VINA_COMMUNE_CODE } from '../sources/prc.ts';
import { loadTsunamiAreas } from '../sources/tsunami.ts';
import type { PrcZone } from '../sources/prc.ts';
import { hazardLevel } from './hazard-level.ts';
import type { PrcZoneRef, Risk } from '../types/settlement.ts';

export type CitedPrcZone = PrcZoneRef & { source_id: string };

export const prcSourceId = (communeCode: string, zone: string): string =>
  `prc:${communeCode}:${zone}`;

export const dominantZone = (
  geometry: Geometry,
  zones: IndexedGeometry<PrcZone>[],
  communeCode: string,
): PrcZone | null => {
  if (communeCode !== PRC_VINA_COMMUNE_CODE) {
    return null;
  }
  const matches = overlapping(geometry, zones, 0).sort((a, b) => b.overlapM2 - a.overlapM2);
  return matches[0]?.value ?? null;
};

export const prcZoneRef = (zone: PrcZone | null, communeCode: string): CitedPrcZone | null =>
  zone
    ? {
        code: zone.code,
        residential_allowed: zone.residentialAllowed,
        source_id: prcSourceId(communeCode, zone.sourceKey),
      }
    : null;

export interface HazardLayers {
  tsunamiAreas: IndexedGeometry<unknown>[];
  wildfire: HazardLayer;
  landslide: HazardLayer;
}

export const loadHazardLayers = (): HazardLayers => ({
  tsunamiAreas: loadTsunamiAreas(),
  wildfire: loadHazardLayer(WILDFIRE_SOURCE, WILDFIRE_LEVEL_FIELD, WILDFIRE_LEVELS),
  landslide: loadHazardLayer(LANDSLIDE_SOURCE, LANDSLIDE_LEVEL_FIELD, LANDSLIDE_LEVELS),
});

const sourceFor = (level: Risk['level'], sourceId: string): string =>
  level === 'unknown' ? MISSING_DATA_SOURCE_ID : sourceId;

const layerRisk = (type: Risk['type'], level: Risk['level'], sourceId: string): Risk => ({
  type,
  level,
  source_id: sourceFor(level, sourceId),
});

export const risksOf = (geometry: Geometry, hazards: HazardLayers): Risk[] => [
  {
    type: 'tsunami',
    level: overlapping(geometry, hazards.tsunamiAreas, MIN_OVERLAP_M2).length > 0 ? 'high' : 'none',
    source_id: TSUNAMI_SOURCE_ID,
  },
  layerRisk('wildfire', hazardLevel(geometry, hazards.wildfire, 'unknown'), WILDFIRE_SOURCE_ID),
  layerRisk(
    'landslide',
    hazardLevel(geometry, hazards.landslide, LANDSLIDE_LEVEL_WITHOUT_HAZARD),
    LANDSLIDE_SOURCE_ID,
  ),
  ...UNAVAILABLE_RISK_TYPES.map((type): Risk => ({
    type,
    level: 'unknown',
    source_id: MISSING_DATA_SOURCE_ID,
  })),
];
