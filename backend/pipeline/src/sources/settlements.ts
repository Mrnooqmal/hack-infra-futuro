import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { read } from 'shapefile';
import type { Feature, Geometry } from 'geojson';
import { bboxCenter, mercatorGeometryToLonLat, type MercatorPoint } from '../geo/web-mercator.ts';
import { rawFilePath } from './raw-files.ts';

export interface SettlementRecord {
  FOLIO_NUM: string | number;
  NOMBRE: string;
  COMUNA: string;
  CUT_C: string | number;
  N_HOG: number | null;
  AN_CAT?: string | null;
  SUP_M2?: string | null;
}

export interface RawSettlement {
  name: string;
  commune: string;
  households: number;
  center: MercatorPoint;
}

export interface SettlementFeature {
  record: SettlementRecord;
  geometry: Geometry;
}

const SETTLEMENTS_SOURCE = 'settlements_shapefile_zip';
const SHAPE_ENTRY = /\.shp$/i;
const DBF_ENTRY = /\.dbf$/i;

const findEntry = (files: Record<string, Uint8Array>, pattern: RegExp): Uint8Array => {
  const name = Object.keys(files).find((entry) => pattern.test(entry));
  if (!name) {
    throw new Error(`Settlements shapefile is missing an entry matching ${pattern}`);
  }
  return files[name] as Uint8Array;
};

const readMercatorFeatures = async (): Promise<Feature<Geometry | null>[]> => {
  const files = unzipSync(readFileSync(rawFilePath(SETTLEMENTS_SOURCE)));
  const collection = await read(
    findEntry(files, SHAPE_ENTRY).slice().buffer,
    findEntry(files, DBF_ENTRY).slice().buffer,
    { encoding: 'utf-8' },
  );
  return collection.features;
};

export const householdsOf = (record: SettlementRecord): number =>
  Math.trunc(Number(record.N_HOG ?? 0));

const toRawSettlement = (feature: Feature<Geometry | null>): RawSettlement | null => {
  const record = feature.properties as unknown as SettlementRecord;
  const center = feature.geometry ? bboxCenter(feature.geometry) : null;
  if (!center) {
    return null;
  }
  return { name: record.NOMBRE, commune: record.COMUNA, households: householdsOf(record), center };
};

export const loadSettlements = async (): Promise<RawSettlement[]> =>
  (await readMercatorFeatures()).map(toRawSettlement).filter((s): s is RawSettlement => s !== null);

export const loadSettlementFeatures = async (): Promise<SettlementFeature[]> =>
  (await readMercatorFeatures())
    .filter((f): f is Feature<Geometry> => f.geometry !== null)
    .map((f) => ({
      record: f.properties as unknown as SettlementRecord,
      geometry: mercatorGeometryToLonLat(f.geometry),
    }));

const DECIMAL_COMMA = ',';

export const catastroAreaM2 = (record: SettlementRecord): number | null => {
  const value = Number(String(record.SUP_M2 ?? '').replace(DECIMAL_COMMA, '.'));
  return Number.isFinite(value) && value > 0 ? value : null;
};
