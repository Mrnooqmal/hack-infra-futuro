import type { Geometry } from 'geojson';
import {
  MISSING_DATA_SOURCE_ID,
  TSUNAMI_SOURCE_ID,
  UNAVAILABLE_RISK_TYPES,
} from '../constants/sources.ts';
import { COMMUNE_CODES, MIN_OVERLAP_M2 } from '../constants/territory.ts';
import { areaM2, overlapping, type IndexedGeometry } from '../geo/overlap.ts';
import type { FiscalParcel } from '../sources/fiscal-lands.ts';
import type { PrcZone } from '../sources/prc.ts';
import { householdsOf, type SettlementFeature } from '../sources/settlements.ts';
import type { PrcZoneRef, Risk, SettlementProperties } from '../types/settlement.ts';

type CitedPrcZone = PrcZoneRef & { source_id: string };

export interface SettlementLayers {
  fiscalParcels: IndexedGeometry<FiscalParcel>[];
  prcZones: IndexedGeometry<PrcZone>[];
  tsunamiAreas: IndexedGeometry<unknown>[];
}

export const settlementId = (folio: string | number): string => `cnc2022-${Number(folio)}`;

export const catastroSourceId = (id: string): string => `minvu_catastro:${id}`;

export const prcSourceId = (communeCode: string, zone: string): string =>
  `prc:${communeCode}:${zone}`;

const fiscalMatches = (geometry: Geometry, layers: SettlementLayers) =>
  overlapping(geometry, layers.fiscalParcels, MIN_OVERLAP_M2);

const dominantZone = (geometry: Geometry, zones: IndexedGeometry<PrcZone>[]): PrcZone | null => {
  const matches = overlapping(geometry, zones, 0).sort((a, b) => b.overlapM2 - a.overlapM2);
  return matches[0]?.value ?? null;
};

const prcZoneRef = (zone: PrcZone | null, communeCode: string): CitedPrcZone | null =>
  zone
    ? {
        code: zone.code,
        residential_allowed: zone.residentialAllowed,
        source_id: prcSourceId(communeCode, zone.code),
      }
    : null;

const risksOf = (geometry: Geometry, layers: SettlementLayers): Risk[] => [
  {
    type: 'tsunami',
    level: overlapping(geometry, layers.tsunamiAreas, MIN_OVERLAP_M2).length > 0 ? 'high' : 'none',
    source_id: TSUNAMI_SOURCE_ID,
  },
  ...UNAVAILABLE_RISK_TYPES.map((type): Risk => ({
    type,
    level: 'unknown',
    source_id: MISSING_DATA_SOURCE_ID,
  })),
];

export const buildSettlement = (
  feature: SettlementFeature,
  layers: SettlementLayers,
): { properties: SettlementProperties; zone: PrcZone | null } => {
  const { record, geometry } = feature;
  const id = settlementId(record.FOLIO_NUM);
  const communeCode = COMMUNE_CODES[record.COMUNA] as string;
  const fiscal = fiscalMatches(geometry, layers);
  const fiscalLandIds = [...new Set(fiscal.map((m) => m.value.landId).filter(Boolean))] as string[];
  const zone = dominantZone(geometry, layers.prcZones);
  const prcZone = prcZoneRef(zone, communeCode);
  const risks = risksOf(geometry, layers);
  return {
    zone,
    properties: {
      id,
      name: record.NOMBRE,
      commune: record.COMUNA,
      households: householdsOf(record),
      area_m2: areaM2(geometry),
      land_ownership: fiscal.length > 0 ? 'fiscal' : 'unknown',
      fiscal_land_ids: fiscalLandIds,
      prc_zone: prcZone,
      risks,
      eviction_rulings: [],
      policy_status: 'unknown',
      source_ids: [
        catastroSourceId(id),
        ...fiscalLandIds.map((landId) => `bienes_nacionales:${landId}`),
        ...(prcZone ? [prcZone.source_id] : []),
        TSUNAMI_SOURCE_ID,
        MISSING_DATA_SOURCE_ID,
      ],
    },
  };
};
