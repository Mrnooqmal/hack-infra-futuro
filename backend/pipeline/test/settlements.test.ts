import { existsSync, readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { describe, expect, it } from 'vitest';
import { dataPath } from '../src/constants/paths.ts';
import { SETTLEMENTS_OUTPUT } from '../src/constants/sources.ts';
import { contractErrors } from '../src/schemas/contracts.ts';
import { ambiguousCodes, residentialAllowed, sectorSlug } from '../src/sources/prc.ts';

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

describe('PRC zone source keys', () => {
  it('slugs sector names without accents', () => {
    expect(sectorSlug('Vistas de Agua Santa')).toBe('vistas-de-agua-santa');
    expect(sectorSlug('Jardín del Mar')).toBe('jardin-del-mar');
  });

  it('flags codes reused with different uses as ambiguous', () => {
    const zones = [
      { ZONA: 'RE', SECTOR: 'A', Uso_Permit: 'Vivienda.', Uso_Prohib: 'Industria.' },
      { ZONA: 'RE', SECTOR: 'B', Uso_Permit: 'Áreas verdes.', Uso_Prohib: 'Vivienda.' },
      { ZONA: 'EE-2', SECTOR: 'A', Uso_Permit: 'Equipamiento.', Uso_Prohib: 'Vivienda.' },
      { ZONA: 'EE-2', SECTOR: 'B', Uso_Permit: 'Equipamiento.', Uso_Prohib: 'Vivienda.' },
    ];
    expect([...ambiguousCodes(zones)]).toEqual(['RE']);
  });
});
