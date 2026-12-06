import type { Geometry } from 'geojson';
import { COMMUNE_CODES, MIN_OVERLAP_M2 } from '../constants/territory.ts';
import { areaM2, overlapping, type IndexedGeometry } from '../geo/overlap.ts';
import { dominantZone, prcZoneRef, risksOf, type HazardLayers } from './territory-layers.ts';
import type { FiscalParcel } from '../sources/fiscal-lands.ts';
import type { PrcZone } from '../sources/prc.ts';
import { householdsOf, type SettlementFeature } from '../sources/settlements.ts';
import type { SettlementProperties } from '../types/settlement.ts';
import { catastro2026SourceId } from '../constants/catastro.ts';
import type { Catastro2026Record } from '../sources/catastro-2026.ts';
import { isFiscalIn2026, policyStatusFrom2026 } from './catastro-2026-status.ts';
import { uniqueIds } from './unique-ids.ts';

export interface SettlementLayers {
  fiscalParcels: IndexedGeometry<FiscalParcel>[];
  prcZones: IndexedGeometry<PrcZone>[];
  hazards: HazardLayers;
  catastro2026: Map<number, Catastro2026Record>;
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
  const zone = dominantZone(geometry, layers.prcZones, communeCode);
  const prcZone = prcZoneRef(zone, communeCode);
  const risks = risksOf(geometry, layers.hazards);
  const record2026 = layers.catastro2026.get(Number(record.FOLIO_NUM));
  const fiscal2026 = isFiscalIn2026(record2026);
  return {
    zone,
    properties: {
      id,
      name: record.NOMBRE,
      commune: record.COMUNA,
      households: householdsOf(record),
      area_m2: areaM2(geometry),
      land_ownership: fiscal.length > 0 || fiscal2026 ? 'fiscal' : 'unknown',
      fiscal_land_ids: fiscalLandIds,
      prc_zone: prcZone,
      risks,
      eviction_rulings: [],
      policy_status: policyStatusFrom2026(record2026),
      source_ids: uniqueIds([
        catastroSourceId(id),
        ...(record2026 ? [catastro2026SourceId(record2026.FOLIO)] : []),
        ...fiscalLandIds.map((landId) => `bienes_nacionales:${landId}`),
        ...(prcZone ? [prcZone.source_id] : []),
        ...risks.map((risk) => risk.source_id),
      ]),
    },
  };
};
