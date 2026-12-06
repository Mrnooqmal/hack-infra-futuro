import { readFileSync } from 'node:fs';
import type { FeatureCollection, Geometry } from 'geojson';
import { configPath, dataPath, RAW_DIR } from '../constants/paths.ts';
import { EXCLUDED_LAND_CONDITION, LAND_COMMUNES, ROL_PATTERN } from '../constants/territory.ts';
import { bboxCenter, type MercatorPoint } from '../geo/web-mercator.ts';

export interface RawFiscalLand {
  iduc: number;
  rol: string;
  comuna_bn: string;
  manzana: number;
  predio: number;
  centro: MercatorPoint;
}

interface FiscalLandProperties {
  iduc: number;
  rol: string | null;
  comuna: string;
  condicion: string;
  geom_3857?: Geometry | null;
}

const rawFilePath = (): string => {
  const sources = JSON.parse(readFileSync(configPath('data-sources.json'), 'utf-8')) as {
    fiscal_lands_valparaiso: { file: string };
  };
  return dataPath(...RAW_DIR, sources.fiscal_lands_valparaiso.file);
};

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
  const collection = JSON.parse(readFileSync(rawFilePath(), 'utf-8')) as FeatureCollection<
    Geometry | null,
    FiscalLandProperties
  >;
  return collection.features
    .map((f) => f.properties)
    .filter(isCandidate)
    .map(toRawFiscalLand)
    .filter((land): land is RawFiscalLand => land !== null);
};
