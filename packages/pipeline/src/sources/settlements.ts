import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { read } from 'shapefile';
import type { Geometry } from 'geojson';
import { configPath, dataPath, RAW_DIR } from '../constants/paths.ts';
import { bboxCenter, type MercatorPoint } from '../geo/web-mercator.ts';

export interface RawSettlement {
  name: string;
  commune: string;
  households: number;
  center: MercatorPoint;
}

interface SettlementProperties {
  NOMBRE: string;
  COMUNA: string;
  N_HOG: number | null;
}

const SHAPE_ENTRY = /\.shp$/i;
const DBF_ENTRY = /\.dbf$/i;

const rawZipPath = (): string => {
  const sources = JSON.parse(readFileSync(configPath('data-sources.json'), 'utf-8')) as {
    settlements_shapefile_zip: { file: string };
  };
  return dataPath(...RAW_DIR, sources.settlements_shapefile_zip.file);
};

const findEntry = (files: Record<string, Uint8Array>, pattern: RegExp): Uint8Array => {
  const name = Object.keys(files).find((entry) => pattern.test(entry));
  if (!name) {
    throw new Error(`Settlements shapefile is missing an entry matching ${pattern}`);
  }
  return files[name] as Uint8Array;
};

const toRawSettlement = (
  properties: SettlementProperties,
  geometry: Geometry | null,
): RawSettlement | null => {
  const center = geometry ? bboxCenter(geometry) : null;
  if (!center) {
    return null;
  }
  return {
    name: properties.NOMBRE,
    commune: properties.COMUNA,
    households: Math.trunc(Number(properties.N_HOG ?? 0)),
    center,
  };
};

export const loadSettlements = async (): Promise<RawSettlement[]> => {
  const files = unzipSync(readFileSync(rawZipPath()));
  const collection = await read(
    findEntry(files, SHAPE_ENTRY).slice().buffer,
    findEntry(files, DBF_ENTRY).slice().buffer,
    { encoding: 'utf-8' },
  );
  return collection.features
    .map((f) => toRawSettlement(f.properties as unknown as SettlementProperties, f.geometry))
    .filter((s): s is RawSettlement => s !== null);
};
