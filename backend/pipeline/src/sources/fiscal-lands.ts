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

const landIdOf = (p: FiscalLandProperties): string | null => {
  const commune = LAND_COMMUNES[p.comuna];
  const match = ROL_PATTERN.exec(p.rol ?? '');
  return commune && match ? `${commune.communeCode}-${Number(match[1])}-${Number(match[2])}` : null;
};

export const loadFiscalParcels = (): IndexedGeometry<FiscalParcel>[] =>
  indexGeometries(
    readRawGeoJson<FiscalLandProperties>(FISCAL_LANDS_SOURCE).features.map((f) => ({
      value: { landId: landIdOf(f.properties) },
      geometry: f.geometry,
    })),
  );
