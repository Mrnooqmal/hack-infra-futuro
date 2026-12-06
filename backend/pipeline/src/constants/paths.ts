import { resolve } from 'node:path';
import { getRepoRoot } from '../config/index.ts';

export const dataPath = (...segments: string[]): string =>
  resolve(getRepoRoot(), 'data', ...segments);

export const configPath = (file: string): string => resolve(getRepoRoot(), 'config', file);

export const CACHE_DIR = ['cache'] as const;
export const RAW_DIR = ['raw'] as const;
export const SII_LANDS_OUTPUT = ['processed', 'terrenos_sii.json'] as const;
