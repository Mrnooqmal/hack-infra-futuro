import { existsSync, readFileSync } from 'node:fs';
import { dataPath, SII_LANDS_OUTPUT } from '../constants/paths.ts';
import type { LandWithSii, SiiResult } from '../services/sii-lookup.ts';

export const siiKey = (communeBn: string, rol: string): string => `${communeBn}|${rol.trim()}`;

export const loadSiiResults = (): Map<string, SiiResult | null> => {
  const file = dataPath(...SII_LANDS_OUTPUT);
  const lands = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf-8')) as LandWithSii[]) : [];
  return new Map(lands.map((land) => [siiKey(land.comuna_bn, land.rol), land.sii]));
};
