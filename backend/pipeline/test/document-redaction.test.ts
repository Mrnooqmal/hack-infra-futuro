import { describe, expect, it } from 'vitest';
import { redactSignatories, remainingSignatories } from '../src/services/document-redaction.ts';

const fictionalDecree =
  'archívese.- Ana Ejemplo Prueba, Alcalde.- Luis Ficticio Demo, Secretario Municipal (S). ' +
  'Saluda a usted, Luis Ficticio Demo, Secretario Municipal (S). Zona Palacio Ejemplo.';

describe('redactSignatories', () => {
  it('replaces each signatory name with its role', () => {
    const clean = redactSignatories(fictionalDecree);
    expect(clean).toContain('[alcalde], Alcalde');
    expect(clean).toContain('[secretario municipal], Secretario Municipal (S)');
    expect(clean).not.toMatch(/Ejemplo Prueba|Ficticio Demo/);
  });

  it('keeps place names that are not signatures', () => {
    expect(redactSignatories(fictionalDecree)).toContain('Zona Palacio Ejemplo');
  });

  it('reports no remaining signatories after redaction', () => {
    expect(remainingSignatories(redactSignatories(fictionalDecree))).toEqual([]);
  });
});
