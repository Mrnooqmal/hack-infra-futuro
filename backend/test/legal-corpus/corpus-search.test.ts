import { describe, expect, it } from 'vitest';
import {
  dictamenKey,
  rulingKey,
  searchDictamenEntries,
  searchRulingEntries,
} from '../../src/services/legal-corpus/corpus-search';
import { dictamenHit, rulingHit, testConfig } from './fixtures';

const entry = <Hit>(hit: Hit, topic = 'tema') => ({
  topic,
  route: '/ruta',
  retrieved_at: '2026-12-06T00:00:00.000Z',
  hit,
});

const search = testConfig.search;

describe('corpus search', () => {
  it('ignores accents and case', () => {
    const entries = [entry(dictamenHit('A1', 'Destinación de INMUEBLES fiscales'))];
    expect(searchDictamenEntries(entries, 'destinacion inmuebles fiscales', search)).toHaveLength(
      1,
    );
  });

  it('matches plural and singular forms through the stem', () => {
    const entries = [entry(dictamenHit('A1', 'terreno fiscal'))];
    expect(searchDictamenEntries(entries, 'terrenos fiscales', search)).toHaveLength(1);
  });

  it('orders by score and then by key', () => {
    const entries = [
      entry(dictamenHit('B2', 'desalojo campamento terreno')),
      entry(dictamenHit('A1', 'desalojo campamento terreno')),
      entry(dictamenHit('C3', 'desalojo campamento')),
    ];
    const found = searchDictamenEntries(entries, 'desalojo campamento terreno', search);
    expect(found.map((hit) => hit.id)).toEqual(['A1', 'B2', 'C3']);
    expect(
      searchDictamenEntries([...entries].reverse(), 'desalojo campamento terreno', search),
    ).toEqual(found);
  });

  it('drops entries below the match ratio', () => {
    const entries = [entry(dictamenHit('A1', 'desalojo'))];
    expect(searchDictamenEntries(entries, 'desalojo campamento terreno fiscal', search)).toEqual(
      [],
    );
  });

  it('limits the number of results', () => {
    const entries = ['A', 'B', 'C', 'D'].map((id) => entry(dictamenHit(id, 'terreno fiscal')));
    expect(searchDictamenEntries(entries, 'terreno fiscal', search)).toHaveLength(
      search.max_results,
    );
  });

  it('uses the originating topic as searchable text', () => {
    const entries = [entry(rulingHit('1-2025', null as unknown as string), 'desalojo campamento')];
    expect(searchRulingEntries(entries, 'desalojo campamento', search)).toHaveLength(1);
  });

  it('returns nothing for a query without usable words', () => {
    expect(searchDictamenEntries([entry(dictamenHit('A1', 'x'))], 'de la', search)).toEqual([]);
  });

  it('keys dictamenes by number and year regardless of id', () => {
    expect(dictamenKey({ ...dictamenHit('000E1', 'x', 'e1') })).toBe(
      dictamenKey(dictamenHit('00E1', 'x', 'E1')),
    );
  });

  it('keys rulings by court without accents or case', () => {
    expect(rulingKey(rulingHit('1-2025', 'x', 'C.A. de Valparaíso'))).toBe(
      rulingKey(rulingHit('1-2025', 'x', 'C.A. DE VALPARAISO')),
    );
  });

  it('does not count stop words in the match ratio', () => {
    const entries = [entry(dictamenHit('A1', 'desalojo campamento'))];
    expect(
      searchDictamenEntries(entries, 'desalojo campamento sobre los del para', search),
    ).toHaveLength(1);
  });
});
