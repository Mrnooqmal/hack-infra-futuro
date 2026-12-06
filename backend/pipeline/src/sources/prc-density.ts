import { readFileSync } from 'node:fs';
import { configPath } from '../constants/paths.ts';
import type { SourceRecord } from '../types/settlement.ts';

interface DensityRow {
  up_to_m2: number | null;
  max_density_hab_ha: number;
  max_density_viv_ha: number;
}

interface DensityTable {
  source_id: string;
  rows: DensityRow[];
}

interface ZoneDensityRef {
  table: string;
  source_id: string;
  document_source_id?: string;
}

export interface DensityConfig {
  tables: Record<string, DensityTable>;
  zones: Record<string, ZoneDensityRef>;
  sources: SourceRecord[];
}

export interface ZoneDensity {
  maxDensityHabHa: number;
  maxDensityVivHa: number;
  sourceIds: string[];
}

export const loadDensityConfig = (): DensityConfig =>
  JSON.parse(readFileSync(configPath('prc-density.json'), 'utf-8')) as DensityConfig;

export const densityKey = (communeCode: string, zoneCode: string): string =>
  `${communeCode}:${zoneCode}`;

const rowForArea = (rows: DensityRow[], areaM2: number): DensityRow | undefined =>
  rows.find((row) => row.up_to_m2 === null || areaM2 <= row.up_to_m2);

export const densityFor = (
  config: DensityConfig,
  communeCode: string,
  zoneCode: string,
  areaM2: number,
): ZoneDensity | null => {
  const zone = config.zones[densityKey(communeCode, zoneCode)];
  const table = zone ? config.tables[zone.table] : undefined;
  const row = table ? rowForArea(table.rows, areaM2) : undefined;
  if (!zone || !table || !row) {
    return null;
  }
  return {
    maxDensityHabHa: row.max_density_hab_ha,
    maxDensityVivHa: row.max_density_viv_ha,
    sourceIds: [
      zone.source_id,
      table.source_id,
      ...(zone.document_source_id ? [zone.document_source_id] : []),
    ],
  };
};
