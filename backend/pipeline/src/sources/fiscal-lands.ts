import type { Geometry } from 'geojson';
import { EXCLUDED_LAND_CONDITION, LAND_COMMUNES, ROL_PATTERN } from '../constants/territory.ts';
import { bboxCenter, type MercatorPoint } from '../geo/web-mercator.ts';
import { indexGeometries, type IndexedGeometry } from '../geo/overlap.ts';
import { readRawGeoJson } from './raw-files.ts';

export interface RawFiscalLand {
  iduc: number;
  rol: string;
  comuna_bn: string;
  manzana: number;
  predio: number;
  centro: MercatorPoint;
}

export interface FiscalLandProperties {
  iduc: number;
  rol: string | null;
  comuna: string;
  condicion: string;
  geom_3857?: Geometry | null;
}

export const FISCAL_LANDS_SOURCE = 'fiscal_lands_valparaiso';

const isCandidate = (p: FiscalLandProperties): boolean =>
  p.comuna in LAND_COMMUNES && p.condicion !== EXCLUDED_LAND_CONDITION && Boolean(p.geom_3857);

const toRawFiscalLand = (p: FiscalLandProperties): RawFiscalLand | null => {
  const match = ROL_PATTERN.exec(p.rol ?? '');
  const centro = p.geom_3857 ? bboxCenter(p.geom_3857) : null;
  if (!match || !centro) {
    return null;
  }
  return {
    iduc: p.iduc,
    rol: p.rol as string,
    comuna_bn: p.comuna,
    manzana: Number(match[1]),
    predio: Number(match[2]),
    centro,
  };
};

export const loadFiscalLands = (): RawFiscalLand[] => {
  return readRawGeoJson<FiscalLandProperties>(FISCAL_LANDS_SOURCE)
    .features.map((f) => f.properties)
    .filter(isCandidate)
    .map(toRawFiscalLand)
    .filter((land): land is RawFiscalLand => land !== null);
};

export interface FiscalParcel {
  landId: string | null;
}

export interface FiscalLandFeature {
  landId: string;
  rol: string;
  communeBn: string;
  geometry: Geometry;
}

const normalizedRol = (rol: string | null): string | null => {
  const match = ROL_PATTERN.exec(rol ?? '');
  return match ? `${Number(match[1])}-${Number(match[2])}` : null;
};

const landIdOf = (p: FiscalLandProperties): string | null => {
  const commune = LAND_COMMUNES[p.comuna];
  const rol = normalizedRol(p.rol);
  return commune && rol ? `${commune.communeCode}-${rol}` : null;
};

export const loadFiscalLandFeatures = (): FiscalLandFeature[] =>
  readRawGeoJson<FiscalLandProperties>(FISCAL_LANDS_SOURCE)
    .features.filter((f) => f.geometry && isCandidate(f.properties))
    .map((f) => ({
      landId: landIdOf(f.properties),
      rol: f.properties.rol ?? '',
      communeBn: f.properties.comuna,
      geometry: f.geometry as Geometry,
    }))
    .filter((f): f is FiscalLandFeature => f.landId !== null);

export interface FiscalLandInfo {
  rol: string;
  communeBn: string;
  condition: string;
  records: number;
}

export const loadFiscalLandInfo = (): Map<string, FiscalLandInfo> => {
  const info = new Map<string, FiscalLandInfo>();
  readRawGeoJson<FiscalLandProperties>(FISCAL_LANDS_SOURCE).features.forEach((f) => {
    const landId = landIdOf(f.properties);
    if (!landId) {
      return;
    }
    const existing = info.get(landId);
    info.set(landId, {
      rol: normalizedRol(f.properties.rol) ?? '',
      communeBn: f.properties.comuna,
      condition: f.properties.condicion,
      records: (existing?.records ?? 0) + 1,
    });
  });
  return info;
};

export const loadFiscalParcels = (): IndexedGeometry<FiscalParcel>[] =>
  indexGeometries(
    readRawGeoJson<FiscalLandProperties>(FISCAL_LANDS_SOURCE).features.map((f) => ({
      value: { landId: landIdOf(f.properties) },
      geometry: f.geometry,
    })),
  );
