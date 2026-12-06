import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CACHE_DIR, dataPath } from '../src/constants/paths.ts';
import { SII_PROPERTY_ENDPOINT } from '../src/constants/croma.ts';
import { cacheFileName } from '../src/integrations/croma/cache.ts';
import { pythonJsonDumps } from '../src/integrations/croma/python-json.ts';

const cachedQueries = [
  { comuna: 'VIÑA DEL MAR', block: 2223, lot: 21 },
  { comuna: 'VALPARAISO', block: 3023, lot: 3 },
  { comuna: '13101', block: 18, lot: 1 },
];

describe('pythonJsonDumps', () => {
  it('matches json.dumps(sort_keys=True) with ensure_ascii', () => {
    expect(pythonJsonDumps({ lot: 21, comuna: 'VIÑA DEL MAR', block: 2223 })).toBe(
      '{"block": 2223, "comuna": "VI\\u00d1A DEL MAR", "lot": 21}',
    );
  });

  it('serializes nested values like Python', () => {
    expect(pythonJsonDumps({ b: [1, true, null], a: { z: 'x"y' } })).toBe(
      '{"a": {"z": "x\\"y"}, "b": [1, true, null]}',
    );
  });
});

describe('cacheFileName', () => {
  it.each(cachedQueries)('finds the Python cache entry for %o', (body) => {
    const file = resolve(dataPath(...CACHE_DIR), cacheFileName(SII_PROPERTY_ENDPOINT, body));
    expect(existsSync(file)).toBe(true);
  });
});
