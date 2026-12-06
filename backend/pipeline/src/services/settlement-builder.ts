import type { Geometry } from 'geojson';
import { MISSING_DATA_SOURCE_ID, TSUNAMI_SOURCE_ID } from '../constants/sources.ts';
import { COMMUNE_CODES, MIN_OVERLAP_M2 } from '../constants/territory.ts';
import { areaM2, overlapping, type IndexedGeometry } from '../geo/overlap.ts';
import { dominantZone, prcZoneRef, risksOf } from './territory-layers.ts';
import type { FiscalParcel } from '../sources/fiscal-lands.ts';
import type { PrcZone } from '../sources/prc.ts';
import { householdsOf, type SettlementFeature } from '../sources/settlements.ts';
import type { SettlementProperties } from '../types/settlement.ts';

export interface SettlementLayers {
  fiscalParcels: IndexedGeometry<FiscalParcel>[];
  prcZones: IndexedGeometry<PrcZone>[];
  tsunamiAreas: IndexedGeometry<unknown>[];
}

export const settlementId = (folio: string | number): string => `cnc2022-${Number(folio)}`;

export const catastroSourceId = (id: string): string => `minvu_catastro:${id}`;

const fiscalMatches = (geometry: Geometry, layers: SettlementLayers) =>
  overlapping(geometry, layers.fiscalParcels, MIN_OVERLAP_M2);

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
  const risks = risksOf(geometry, layers.tsunamiAreas);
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
