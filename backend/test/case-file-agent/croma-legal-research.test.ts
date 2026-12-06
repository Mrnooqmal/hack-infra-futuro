import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CROMA_LEGAL_ROUTES } from '../../src/constants/croma-legal';
import {
  createCromaLegalResearch,
  type CromaQuery,
} from '../../src/integrations/croma/legal-research';
import { listCachedNorms } from '../../src/integrations/croma/ley-chile-cache';
import { redactNames, caseTitleParties } from '../../src/integrations/croma/name-redaction';
import { ArticleUnavailableError } from '../../src/services/case-file-agent/legal-research-port';

const FICTIONAL_RULING = {
  id: '1000001',
  case_number: '1234-2025',
  ruling_date: '2025-06-01',
  court: 'C.A. de Valparaíso',
  case_title: 'PERENGANO TAL CON FISCO DE CHILE',
  outcome: 'RECHAZA RECURSO',
  appeal_type: '(CIVIL) APELACIÓN PROTECCIÓN',
  matters: ['PROTECCION'],
  descriptors: ['Desalojo', 'Propiedad fiscal'],
  cited_norms: ['DECRETO LEY 1939 ART. 19'],
  judges: ['Mengana Ficticia Ruiz'],
  signatories: ['Zutano Inventado'],
  drafting_judge: null,
  rapporteur: null,
  excerpt:
    'Recurso deducido por Perengano Tal, RUT 12.345.678-9, contra el Fisco. Redactó la ministra Mengana Ficticia Ruiz. Comparece don Fulano De Prueba.',
};

const FICTIONAL_DICTAMEN = {
  id: 'E000001N26',
  number: 'E1',
  year: 2026,
  issued_date: '2026-01-15',
  subject: 'Sobre destinación de inmueble fiscal a SERVIU, a solicitud de Sutana Ejemplo.',
  legal_sources: 'DL 1939 art/56',
  recipients: 'Sutana Ejemplo',
  attorneys: 'ABC',
  official_url: null,
};

const replies: Record<string, unknown> = {
  [CROMA_LEGAL_ROUTES.dictamenesSearch]: { data: { results: [FICTIONAL_DICTAMEN] } },
  [CROMA_LEGAL_ROUTES.supremeCourtSearch]: { data: { results: [] } },
  [CROMA_LEGAL_ROUTES.appealsCourtSearch]: {
    data: { results: [FICTIONAL_RULING, { ...FICTIONAL_RULING, id: '2', case_number: null }] },
  },
};

const fakeQuery = (calls: Array<{ route: string; body: unknown }>): CromaQuery => {
  return async (route, body) => {
    calls.push({ route, body });
    return { status: 200, cuerpo: replies[route] as Record<string, unknown> };
  };
};

const leyChileCacheDir = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'hif-leychile-'));
  writeFileSync(
    join(dir, 'cl_leychile_norm_v1_0000000000000000.json'),
    JSON.stringify({
      status: 200,
      cuerpo: {
        data: {
          norm: {
            norm_id: '9999999',
            name: 'Norma ficticia',
            title: 'Norma ficticia de prueba',
            official_url: null,
            articles: [
              { norm_id: '9999999', kind: 'Capítulo', name: 'I', text: 'Capítulo' },
              { norm_id: '9999999', kind: 'Artículo', name: '55', text: 'Texto ficticio art 55.' },
            ],
          },
        },
      },
    }),
  );
  writeFileSync(join(dir, 'cl_sii-mapas_property_v1_0000000000000000.json'), '{}');
  return dir;
};

const research = (calls: Array<{ route: string; body: unknown }> = []) =>
  createCromaLegalResearch({
    query: fakeQuery(calls),
    perPage: 5,
    leyChileCacheDir: leyChileCacheDir(),
  });

describe('name redaction', () => {
  it('keeps institutions and replaces people from the case title', () => {
    expect(caseTitleParties('PERENGANO TAL Y OTRO CON FISCO DE CHILE')).toEqual([
      { name: 'PERENGANO TAL', role: '[reclamante]' },
    ]);
  });

  it('splits real case title formats and skips companies', () => {
    expect(caseTitleParties('INMOBILIARIA FICTICIA LIMITADA/PERENGANO')).toEqual([
      { name: 'PERENGANO', role: '[demandado]' },
    ]);
    expect(
      caseTitleParties('SOCIEDAD FICTICIA LIMITADA CONTRA ZUTANEZ TALES FULANA').map(
        (party) => party.name,
      ),
    ).toEqual(['ZUTANEZ TALES FULANA']);
  });

  it('removes the whole name when the case title only has the surname', () => {
    const parties = caseTitleParties('INMOBILIARIA FICTICIA LIMITADA/PERENGANO');
    const text = redactNames(
      'Recurso en contra de Fulanita Perengano Tales y de doña Menganita de la Fuente Inventada, ocupantes del predio Fundo Ficticio.',
      parties,
    );
    expect(text).not.toMatch(/Fulanita|Perengano|Tales|Menganita|Fuente|Inventada/);
    expect(text).toContain('en contra de [demandado] y de doña [persona],');
    expect(text).toContain('Fundo Ficticio');
  });

  it('replaces known names, RUT and names after honorifics', () => {
    const text = redactNames(
      FICTIONAL_RULING.excerpt,
      caseTitleParties(FICTIONAL_RULING.case_title),
    );
    expect(text).not.toMatch(/Perengano|Fulano|12\.345/);
    expect(text).toContain('[reclamante]');
    expect(text).toContain('[rut]');
    expect(text).toContain('don [persona]');
  });
});

describe('Croma legal research', () => {
  it('builds dictamen hits with the permanent id and no recipient names', async () => {
    const calls: Array<{ route: string; body: unknown }> = [];
    const [hit] = await research(calls).searchDictamenes('destinación');
    expect(calls).toEqual([
      { route: CROMA_LEGAL_ROUTES.dictamenesSearch, body: { query: 'destinación', per_page: 5 } },
    ]);
    expect(hit).toMatchObject({ id: 'E000001N26', title: 'Dictamen E1/2026 de la Contraloría' });
    expect(hit?.text).toContain('[destinatario]');
    expect(hit?.text).not.toContain('Sutana');
  });

  it('builds ruling excerpts only from structured fields, never from the ruling text', async () => {
    const [hit] = await research().searchRulings('desalojo');
    expect(hit?.text).toBe(
      'Recurso: (CIVIL) APELACIÓN PROTECCIÓN. Materias: PROTECCION. Descriptores: Desalojo; Propiedad fiscal. Normas citadas: DECRETO LEY 1939 ART. 19. Resultado: RECHAZA RECURSO.',
    );
    expect(hit?.text).not.toContain('Recurso deducido');
  });

  it('searches both courts, drops rulings without rol and hides every name', async () => {
    const hits = await research().searchRulings('desalojo');
    expect(hits).toHaveLength(1);
    const serialized = JSON.stringify(hits);
    ['Perengano', 'Mengana', 'Zutano', 'Fulano', '12.345.678'].forEach((name) =>
      expect(serialized).not.toContain(name),
    );
    expect(hits[0]?.title).toBe('Fallo de C.A. de Valparaíso, rol 1234-2025');
  });

  it('alternates supreme and appeals court rulings', async () => {
    const supremeRuling = {
      ...FICTIONAL_RULING,
      id: '9',
      court: 'Corte Suprema',
      case_number: '9-2025',
    };
    const alternating = createCromaLegalResearch({
      query: async (route) => ({
        status: 200,
        cuerpo: {
          data: {
            results:
              route === CROMA_LEGAL_ROUTES.supremeCourtSearch
                ? [supremeRuling, { ...supremeRuling, case_number: '10-2025' }]
                : [FICTIONAL_RULING],
          },
        },
      }),
      perPage: 5,
      leyChileCacheDir: leyChileCacheDir(),
    });
    const hits = await alternating.searchRulings('desalojo');
    expect(hits.map((hit) => hit.rol)).toEqual(['9-2025', '1234-2025', '10-2025']);
  });

  it('lists the norms available in the Ley Chile cache', async () => {
    expect(await listCachedNorms(leyChileCacheDir())).toEqual([
      { norm_id: '9999999', title: 'Norma ficticia' },
    ]);
  });

  it('reads articles only from the Ley Chile cache', async () => {
    const article = await research().readArticle('9999999', 'Artículo 55');
    expect(article).toMatchObject({ norm_id: '9999999', text: 'Texto ficticio art 55.' });
    await expect(research().readArticle('9999999', '56')).rejects.toThrow(
      'not in the Ley Chile cache',
    );
    await expect(research().readArticle('9999999', '56')).rejects.toBeInstanceOf(
      ArticleUnavailableError,
    );
  });

  it('fails when Croma does not answer 200', async () => {
    const failing = createCromaLegalResearch({
      query: async () => ({ status: 429, cuerpo: null }),
      perPage: 5,
      leyChileCacheDir: leyChileCacheDir(),
    });
    await expect(failing.searchDictamenes('x')).rejects.toThrow('429');
  });
});
