import { existsSync, readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { describe, expect, it } from 'vitest';
import { dataPath } from '../src/constants/paths.ts';
import { LANDS_OUTPUT } from '../src/constants/sources.ts';
import { contractErrors } from '../src/schemas/contracts.ts';
import { estimatedCapacityHouseholds } from '../src/services/capacity.ts';
import { densityFor, loadDensityConfig } from '../src/sources/prc-density.ts';

describe('estimatedCapacityHouseholds', () => {
  it('returns null without a maximum density', () => {
    expect(estimatedCapacityHouseholds(null, 10_000)).toBeNull();
  });

  it('multiplies dwellings per hectare by the area in hectares', () => {
    expect(estimatedCapacityHouseholds(434, 8_485)).toBe(368);
  });
});

describe('densityFor', () => {
  const config = loadDensityConfig();

  it('uses the last row of table 2 for V7 lots over 1,000 m2', () => {
    expect(densityFor(config, '05109', 'V7', 8_485)).toMatchObject({
      maxDensityHabHa: 1734,
      maxDensityVivHa: 434,
    });
  });

  it('uses the first row for small V7 lots', () => {
    expect(densityFor(config, '05109', 'V7', 450)?.maxDensityVivHa).toBe(239);
  });

  it('returns null for zones without a configured table', () => {
    expect(densityFor(config, '05109', 'REP-2', 2_513)).toBeNull();
  });
});

const output = dataPath(...LANDS_OUTPUT);

describe.runIf(existsSync(output))('lands.geojson', () => {
  const collection = JSON.parse(readFileSync(output, 'utf-8')) as FeatureCollection;

  it('validates every feature against land.schema.json', () => {
    const errors = collection.features.flatMap((f) =>
      contractErrors('land.schema.json', f.properties),
    );
    expect(errors).toEqual([]);
  });

  it('has one feature per land id', () => {
    const ids = collection.features.map((f) => f.properties?.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
