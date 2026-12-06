import type { Geometry } from 'geojson';
import {
  EQUIPMENT_ADDRESS,
  EQUIPMENT_ADDRESS_NOTE,
  MISSING_DATA_SOURCE_ID,
  SII_NOT_FOUND_NOTE,
  SII_PENDING_NOTE,
  SII_VACANT_DESTINATION,
  TSUNAMI_SOURCE_ID,
} from '../constants/sources.ts';
import { LAND_COMMUNES } from '../constants/territory.ts';
import { areaM2, type IndexedGeometry } from '../geo/overlap.ts';
import { unionGeometries } from '../geo/union.ts';
import type { FiscalLandFeature } from '../sources/fiscal-lands.ts';
import type { PrcZone } from '../sources/prc.ts';
import { densityKey } from '../sources/prc-density.ts';
import { siiKey } from '../sources/sii-results.ts';
import type { LandProperties } from '../types/settlement.ts';
import { estimatedCapacityHouseholds } from './capacity.ts';
import type { SiiResult } from './sii-lookup.ts';
import { dominantZone, prcZoneRef, risksOf } from './territory-layers.ts';

export interface LandLayers {
  prcZones: IndexedGeometry<PrcZone>[];
  tsunamiAreas: IndexedGeometry<unknown>[];
  siiResults: Map<string, SiiResult | null>;
  personsPerHousehold: number;
  zoneDensities: Record<string, { max_density_hab_ha: number; source_id: string }>;
}

export interface BuiltLand {
  geometry: Geometry;
  properties: LandProperties;
  zone: PrcZone | null;
  sii: SiiResult | null;
}

export const groupByLandId = (features: FiscalLandFeature[]): FiscalLandFeature[][] => {
  const groups = new Map<string, FiscalLandFeature[]>();
  features.forEach((f) => groups.set(f.landId, [...(groups.get(f.landId) ?? []), f]));
  return [...groups.values()];
};

const siiNote = (sii: SiiResult | null): string | null => {
  if (!sii) {
    return SII_PENDING_NOTE;
  }
  if (!sii.encontrado) {
    return SII_NOT_FOUND_NOTE;
  }
  return sii.direccion && EQUIPMENT_ADDRESS.test(sii.direccion) ? EQUIPMENT_ADDRESS_NOTE : null;
};

const vacantOf = (landId: string, sii: SiiResult | null): LandProperties['vacant'] => ({
  value: sii?.encontrado ? sii.destino === SII_VACANT_DESTINATION : null,
  sii_destination: sii?.destino ?? null,
  notes: siiNote(sii),
  source_id: sii?.encontrado ? `sii_mapas:${landId}` : MISSING_DATA_SOURCE_ID,
});

export const buildLand = (group: FiscalLandFeature[], layers: LandLayers): BuiltLand => {
  const first = group[0] as FiscalLandFeature;
  const commune = LAND_COMMUNES[first.communeBn];
  const communeCode = commune?.communeCode ?? '';
  const geometry = unionGeometries(group.map((f) => f.geometry));
  const area = areaM2(geometry) ?? 0;
  const sii = layers.siiResults.get(siiKey(first.communeBn, first.rol)) ?? null;
  const zone = dominantZone(geometry, layers.prcZones);
  const prcRef = prcZoneRef(zone, communeCode);
  const vacant = vacantOf(first.landId, sii);
  const density = zone ? layers.zoneDensities[densityKey(communeCode, zone.code)] : undefined;
  const maxDensity = density?.max_density_hab_ha ?? null;
  return {
    geometry,
    zone,
    sii,
    properties: {
      id: first.landId,
      rol: first.landId.slice(communeCode.length + 1),
      commune: commune?.settlementCommune ?? first.communeBn,
      address: sii?.direccion ?? null,
      area_m2: area,
      vacant,
      prc_zone: prcRef ? { ...prcRef, max_density_hab_ha: maxDensity } : null,
      estimated_capacity_households: estimatedCapacityHouseholds(
        maxDensity,
        area,
        layers.personsPerHousehold,
      ),
      risks: risksOf(geometry, layers.tsunamiAreas),
      services: { school_m: null, health_center_m: null, transport_m: null, source_ids: [] },
      legal_evidence: [],
      source_ids: [
        `bienes_nacionales:${first.landId}`,
        ...(sii?.encontrado ? [`sii_mapas:${first.landId}`] : []),
        ...(prcRef ? [prcRef.source_id] : []),
        ...(density ? [density.source_id] : []),
        TSUNAMI_SOURCE_ID,
        MISSING_DATA_SOURCE_ID,
      ],
    },
  };
};
