import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CROMA_CACHE_KEY_LENGTH } from '../../constants/croma.ts';
import { CACHE_DIR, dataPath } from '../../constants/paths.ts';
import { pythonJsonDumps, type JsonValue } from './python-json.ts';

export interface CromaResponse {
  status: number;
  cuerpo: Record<string, unknown> | null;
  restantes?: string | null;
  cache?: string | null;
}

const trimSlashes = (route: string): string => route.replace(/^\/+|\/+$/g, '');

export const cacheFileName = (route: string, body: JsonValue): string => {
  const digest = createHash('sha256')
    .update(`${route}|${pythonJsonDumps(body)}`)
    .digest('hex');
  return `${trimSlashes(route).replaceAll('/', '_')}_${digest.slice(0, CROMA_CACHE_KEY_LENGTH)}.json`;
};

const cacheFile = (route: string, body: JsonValue): string =>
  resolve(dataPath(...CACHE_DIR), cacheFileName(route, body));

export const isCached = (route: string, body: JsonValue): boolean =>
  existsSync(cacheFile(route, body));

export const readCached = (route: string, body: JsonValue): CromaResponse =>
  JSON.parse(readFileSync(cacheFile(route, body), 'utf-8')) as CromaResponse;

export const writeCached = (route: string, body: JsonValue, response: CromaResponse): void => {
  mkdirSync(dataPath(...CACHE_DIR), { recursive: true });
  writeFileSync(cacheFile(route, body), JSON.stringify(response, null, 1));
};
