import { describe, expect, it } from 'vitest';
import { isFiscalIn2026, policyStatusFrom2026 } from '../src/services/catastro-2026-status.ts';
import type { Catastro2026Record } from '../src/sources/catastro-2026.ts';

const record = (overrides: Partial<Catastro2026Record>): Catastro2026Record => ({
  FOLIO: 1,
  NOM: 'Campamento ficticio',
  COM: 'Viña del Mar',
  EST: 'VIGENTE',
  HOGARESCAT: 10,
  ESTRATEGIA: 'RELOCALIZACIÓN',
  PROPIEDADD: 'PRIVADO',
  ...overrides,
});

describe('2026 catastro rules', () => {
  it('marks fiscal ownership only when the catastro says FISCAL', () => {
    expect(isFiscalIn2026(record({ PROPIEDADD: 'FISCAL' }))).toBe(true);
    expect(isFiscalIn2026(record({ PROPIEDADD: 'MIXTO' }))).toBe(false);
    expect(isFiscalIn2026(undefined)).toBe(false);
  });

  it('maps every radication strategy to radicacion_in_progress', () => {
    for (const strategy of ['RADICACIÓN', 'RADICACIÓN-URB', 'RAD-CNT', 'RADICACIÓN -CNT']) {
      expect(policyStatusFrom2026(record({ ESTRATEGIA: strategy }))).toBe('radicacion_in_progress');
    }
  });

  it('leaves relocation and missing records as unknown', () => {
    expect(policyStatusFrom2026(record({ ESTRATEGIA: 'RELOCALIZACIÓN' }))).toBe('unknown');
    expect(policyStatusFrom2026(undefined)).toBe('unknown');
  });
});
