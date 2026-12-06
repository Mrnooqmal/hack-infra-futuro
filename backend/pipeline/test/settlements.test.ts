import { existsSync, readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { describe, expect, it } from 'vitest';
import { dataPath } from '../src/constants/paths.ts';
import { SETTLEMENTS_OUTPUT } from '../src/constants/sources.ts';
import { contractErrors } from '../src/schemas/contracts.ts';
import { residentialAllowed } from '../src/sources/prc.ts';

describe('residentialAllowed', () => {
  it('accepts zones that permit residential use', () => {
    expect(
      residentialAllowed('Residencial. Equipamiento de: comercio.', 'Todos los no mencionados'),
    ).toBe(true);
  });

  it('rejects zones that prohibit housing', () => {
    expect(residentialAllowed('Residencial. Equipamiento.', 'Vivienda, Apart-Hotel')).toBe(false);
  });

  it('rejects caretaker-only housing', () => {
    expect(
      residentialAllowed('Residencial (vivienda del cuidador).', 'Todos los no mencionados'),
    ).toBe(false);
  });

  it('returns null when the layer has no information', () => {
    expect(residentialAllowed('Sin información', 'Sin información')).toBeNull();
  });
});

const output = dataPath(...SETTLEMENTS_OUTPUT);

describe.runIf(existsSync(output))('settlements.geojson', () => {
  const collection = JSON.parse(readFileSync(output, 'utf-8')) as FeatureCollection;

  it('validates every feature against settlement.schema.json', () => {
    const errors = collection.features.flatMap((f) =>
      contractErrors('settlement.schema.json', f.properties),
    );
    expect(errors).toEqual([]);
  });

  it('has unique ids', () => {
    const ids = collection.features.map((f) => f.properties?.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
