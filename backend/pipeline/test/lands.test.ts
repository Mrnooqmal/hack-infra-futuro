import { existsSync, readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { describe, expect, it } from 'vitest';
import { dataPath } from '../src/constants/paths.ts';
import { LANDS_OUTPUT } from '../src/constants/sources.ts';
import { contractErrors } from '../src/schemas/contracts.ts';
import { estimatedCapacityHouseholds } from '../src/services/capacity.ts';

describe('estimatedCapacityHouseholds', () => {
  it('returns null without a maximum density', () => {
    expect(estimatedCapacityHouseholds(null, 10_000, 2.8)).toBeNull();
  });

  it('converts density, area and persons per household into households', () => {
    expect(estimatedCapacityHouseholds(280, 10_000, 2.8)).toBe(100);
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
