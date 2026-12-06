import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDocumentReader } from '../../src/integrations/documents/document-reader';
import type { Source } from '@hif/contracts';

const REPO = resolve(import.meta.dirname, '../../..');
const DOCS_DIR = resolve(REPO, 'data/documents');
const SOURCES = JSON.parse(
  readFileSync(resolve(REPO, 'data/processed/sources.json'), 'utf-8'),
) as Source[];
const PRC_CONFIG = JSON.parse(readFileSync(resolve(REPO, 'config/prc-density.json'), 'utf-8')) as {
  tables: Record<
    string,
    {
      rows: Array<{
        up_to_m2: number | null;
        max_density_hab_ha: number;
        max_density_viv_ha: number;
      }>;
    }
  >;
};

const reader = createDocumentReader({ documentsDir: DOCS_DIR, sources: SOURCES });

const stripSeparators = (value: string): string => value.toLowerCase().replace(/[.,\s]/g, '');

describe('document reader', () => {
  it('reads the V7 density passages from the Viña del Mar ordinance', async () => {
    const passages = await reader('ordenanza-prc-vina', 'densidad zona V7');
    expect(passages.length).toBeGreaterThan(0);
    expect(passages[0]?.title).toContain('Ordenanza');
    const all = passages.map((passage) => passage.text).join('\n');
    expect(all).toContain('TABLA 2');
    expect(all).toContain('Tabla 2');
    expect(stripSeparators(all)).toContain('v7');
    expect(passages.some((passage) => passage.location?.includes('V 7'))).toBe(true);
  });

  it('returns the same density values as config/prc-density.json', async () => {
    const passages = await reader('ordenanza-prc-vina', 'densidad zona V7');
    const all = stripSeparators(passages.map((passage) => passage.text).join('\n'));
    const rows = PRC_CONFIG.tables['05109:tabla_2']?.rows ?? [];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(all).toContain(String(row.max_density_hab_ha));
      expect(all).toContain(String(row.max_density_viv_ha));
    }
  });

  it('finds the V7 density table in a query that mixes density with other topics', async () => {
    const passages = await reader(
      'ordenanza-prc-vina',
      'zona V7 usos de suelo densidad y áreas de riesgo remoción en masa',
    );
    const locations = passages.map((passage) => passage.location);
    expect(locations[0]).toBe('Artículo 17, Zona V 7');
    expect(locations[1]).toBe('Artículo 6');
    expect(passages[1]?.text).toContain('TABLA 2');
    expect(passages[1]?.text).toContain('Se aplica sobre Zonas V7');
  });

  it('rejects an invalid slug and an unknown slug', async () => {
    await expect(reader('../secrets', 'densidad')).rejects.toThrow('inválido');
    await expect(reader('documento-que-no-existe', 'densidad')).rejects.toThrow(
      'uploaded_document',
    );
  });

  it.each(['zona V7', 'Zona V 7', 'zona v-7', 'usos de suelo V7'])(
    'puts the "Zona V 7" section first for the query "%s"',
    async (query) => {
      const passages = await reader('ordenanza-prc-vina', query);
      expect(passages[0]?.location).toBe('Artículo 17, Zona V 7');
      expect(passages[0]?.text).toContain('Usos del suelo');
    },
  );

  it('does not confuse zone V7 with other V zones', async () => {
    const passages = await reader('ordenanza-prc-vina', 'zona V7');
    const zoneLocations = passages
      .map((passage) => passage.location ?? '')
      .filter((location) => location.includes('Zona'));
    expect(zoneLocations).toEqual(['Artículo 17, Zona V 7']);
  });

  it('returns no passages for a query with no terms', async () => {
    await expect(reader('ordenanza-prc-vina', '!!!')).resolves.toEqual([]);
  });

  it('redacts signatory names in the passages', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hif-documents-'));
    writeFileSync(
      join(dir, 'informe-ficticio.md'),
      'ARTICULO 1. INFORME.\n\nJuan Pérez, Alcalde. Saluda a usted, Juan Pérez, Secretario Municipal. Densidad de la zona 300 hab/ha.\n',
    );
    const fakeSources: Source[] = [
      {
        id: 'uploaded_document:informe-ficticio',
        type: 'uploaded_document',
        title: 'Informe ficticio',
        url: null,
        reference: null,
        excerpt: null,
        data_date: null,
        retrieved_at: '2026-12-06T00:00:00-03:00',
      },
    ];
    const localReader = createDocumentReader({ documentsDir: dir, sources: fakeSources });
    const passages = await localReader('informe-ficticio', 'densidad');
    expect(passages).toHaveLength(1);
    expect(passages[0]?.text).not.toContain('Juan');
    expect(passages[0]?.text).toContain('[firmante]');
  });

  it('redacts person names in the passages', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hif-documents-'));
    writeFileSync(
      join(dir, 'informe-ficticio.md'),
      'ARTICULO 1. INFORME.\n\nDon Juan Pérez firma el informe. Densidad de la zona 300 hab/ha.\n',
    );
    const fakeSources: Source[] = [
      {
        id: 'uploaded_document:informe-ficticio',
        type: 'uploaded_document',
        title: 'Informe ficticio',
        url: null,
        reference: null,
        excerpt: null,
        data_date: null,
        retrieved_at: '2026-12-06T00:00:00-03:00',
      },
    ];
    const localReader = createDocumentReader({ documentsDir: dir, sources: fakeSources });
    const passages = await localReader('informe-ficticio', 'densidad');
    expect(passages).toHaveLength(1);
    expect(passages[0]?.text).not.toContain('Juan');
    expect(passages[0]?.text).toContain('[persona]');
  });
});
