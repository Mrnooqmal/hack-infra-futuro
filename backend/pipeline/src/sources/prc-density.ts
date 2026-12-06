import { readFileSync } from 'node:fs';
import { configPath } from '../constants/paths.ts';

interface ZoneDensity {
  max_density_hab_ha: number;
  source_id: string;
}

interface DensityConfig {
  zones: Record<string, ZoneDensity>;
}

export const loadZoneDensities = (): Record<string, ZoneDensity> =>
  (JSON.parse(readFileSync(configPath('prc-density.json'), 'utf-8')) as DensityConfig).zones;

export const densityKey = (communeCode: string, zoneCode: string): string =>
  `${communeCode}:${zoneCode}`;
