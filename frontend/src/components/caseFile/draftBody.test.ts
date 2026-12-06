import { describe, expect, it } from 'vitest';
import { draftPlainText, draftSegments } from './draftBody';

const BODY =
  'Se solicita la transferencia del rol 2223-21. [Fuentes: sii_mapas:a, bienes_nacionales:b]\n\nFundamento legal. [Fuentes: ley_chile:c]\n\nSaluda atentamente,';

describe('draftSegments', () => {
  it('splits the body at each sources mark and keeps the ids', () => {
    const segments = draftSegments(BODY);
    expect(segments.map((s) => s.sourceIds)).toEqual([
      ['sii_mapas:a', 'bienes_nacionales:b'],
      ['ley_chile:c'],
      [],
    ]);
    expect(segments[0]?.text).toBe('Se solicita la transferencia del rol 2223-21.');
    expect(segments.map((s) => s.text).join('')).not.toContain('[Fuentes');
  });

  it('returns the whole body when there are no marks', () => {
    expect(draftSegments('Texto simple')).toEqual([{ text: 'Texto simple', sourceIds: [] }]);
  });
});

describe('draftPlainText', () => {
  it('removes the sources marks for copying', () => {
    expect(draftPlainText(BODY)).toBe(
      'Se solicita la transferencia del rol 2223-21.\n\nFundamento legal.\n\nSaluda atentamente,',
    );
  });
});
