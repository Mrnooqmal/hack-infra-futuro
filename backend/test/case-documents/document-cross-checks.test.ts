import type { Land } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { CROSS_CHECK_RESULTS } from '../../src/constants/document-checklists';
import { reviewCaseDocuments } from '../../src/services/case-file-agent/document-review';

const CHECKLISTS = loadDocumentChecklists();
const DOCUMENT_SOURCE_ID = 'uploaded_document:documento-ficticio';
const ZONE_SOURCE_ID = 'prc:05109:V7';
const AREA_SOURCE_ID = 'bienes_nacionales:05109-2223-21';
const ROL_SOURCE_ID = 'sii_mapas:05109-2223-21';

const LAND: Land = {
  id: '05109-2223-21',
  rol: '2223-21',
  commune: 'Viña del Mar',
  area_m2: 1567.4,
  vacant: { value: true, source_id: ROL_SOURCE_ID },
  prc_zone: {
    code: 'V7',
    residential_allowed: true,
    max_density_hab_ha: 1734,
    source_id: ZONE_SOURCE_ID,
  },
  estimated_capacity_households: 120,
  risks: [],
  services: {},
  legal_evidence: [],
  source_ids: [AREA_SOURCE_ID],
};

const crossCheck = (text: string, itemId: string, land: Land = LAND) =>
  reviewCaseDocuments(
    [
      {
        slug: 'documento-ficticio',
        source_id: DOCUMENT_SOURCE_ID,
        title: 'Documento ficticio',
        text,
        retrieved_at: '2026-12-06T12:00:00.000Z',
      },
    ],
    CHECKLISTS,
    land,
  )?.documents[0]?.cross_checks.find((check) => check.item_id === itemId);

const fiscalSheet = (...lines: string[]) => ['Ficha del inmueble fiscal', ...lines].join('\n');
const cip = (...lines: string[]) => ['Certificado de informaciones previas', ...lines].join('\n');
const feasibility = (...lines: string[]) =>
  ['Certificado de factibilidad de dación de servicios', ...lines].join('\n');
const permit = (...lines: string[]) => ['Permiso de edificación', ...lines].join('\n');

const withZone = (zone: Partial<NonNullable<Land['prc_zone']>>): Land => ({
  ...LAND,
  prc_zone: { ...(LAND.prc_zone as NonNullable<Land['prc_zone']>), ...zone },
});

describe('commune cross check', () => {
  it('matches ignoring accents, case and extra spaces', () => {
    expect(crossCheck(fiscalSheet('Comuna:  VIÑA DEL MAR.'), 'comuna')).toEqual({
      item_id: 'comuna',
      field: 'land.commune',
      result: CROSS_CHECK_RESULTS.match,
      declared: 'vina del mar',
      case_value: 'vina del mar',
      source_ids: [DOCUMENT_SOURCE_ID, ROL_SOURCE_ID],
    });
  });

  it('reports a mismatch for another commune', () => {
    expect(crossCheck(fiscalSheet('Comuna: Valparaíso.'), 'comuna')).toMatchObject({
      result: CROSS_CHECK_RESULTS.mismatch,
      declared: 'valparaiso',
    });
  });

  it('reports not_declared when the document has no commune', () => {
    expect(crossCheck(fiscalSheet('Rol: 2223-21.'), 'comuna')).toMatchObject({
      result: CROSS_CHECK_RESULTS.notDeclared,
      declared: null,
      source_ids: [ROL_SOURCE_ID],
    });
  });

  it('reports no_case_value when the land has no commune', () => {
    expect(
      crossCheck(fiscalSheet('Comuna: Viña del Mar.'), 'comuna', { ...LAND, commune: ' ' }),
    ).toMatchObject({
      result: CROSS_CHECK_RESULTS.noCaseValue,
      source_ids: [DOCUMENT_SOURCE_ID],
    });
  });
});

describe('area cross check', () => {
  it('reads thousands separators and matches within the tolerance', () => {
    expect(crossCheck(fiscalSheet('Superficie: 1.567 m2.'), 'superficie')).toEqual({
      item_id: 'superficie',
      field: 'land.area_m2',
      result: CROSS_CHECK_RESULTS.match,
      declared: '1567',
      case_value: 1567.4,
      source_ids: [DOCUMENT_SOURCE_ID, AREA_SOURCE_ID],
    });
  });

  it('reads decimal commas and the m² sign', () => {
    expect(crossCheck(fiscalSheet('Superficie total: 1.567,40 m²'), 'superficie')).toMatchObject({
      result: CROSS_CHECK_RESULTS.match,
      declared: '1567.4',
    });
  });

  it('reports a mismatch outside the tolerance', () => {
    expect(crossCheck(fiscalSheet('Superficie: 8.485 m2.'), 'superficie')).toMatchObject({
      result: CROSS_CHECK_RESULTS.mismatch,
      declared: '8485',
    });
  });

  it('ignores the minimum subdivision area', () => {
    expect(
      crossCheck(fiscalSheet('Superficie de subdivisión predial mínima: 240 m2.'), 'superficie'),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.notDeclared });
  });

  it('reports no_case_value when the land has no area', () => {
    expect(
      crossCheck(fiscalSheet('Superficie: 1.567 m2.'), 'superficie', { ...LAND, area_m2: 0 }),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.noCaseValue });
  });
});

describe('residential use cross check', () => {
  it('matches when the permitted uses include housing', () => {
    expect(
      crossCheck(
        cip('a) Usos de suelo permitidos: Residencial (vivienda). Usos prohibidos: industria.'),
        'usos_de_suelo',
      ),
    ).toEqual({
      item_id: 'usos_de_suelo',
      field: 'land.prc_zone.residential_allowed',
      result: CROSS_CHECK_RESULTS.match,
      declared: 'true',
      case_value: 'true',
      source_ids: [DOCUMENT_SOURCE_ID, ZONE_SOURCE_ID],
    });
  });

  it('reports a mismatch when housing is only among the prohibited uses', () => {
    expect(
      crossCheck(
        cip('Usos de suelo permitidos: Equipamiento deportivo. Usos prohibidos: vivienda.'),
        'usos_de_suelo',
      ),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.mismatch, declared: 'false' });
  });

  it('reads the building use of a permit', () => {
    expect(
      crossCheck(permit('Destino de la edificación: vivienda.'), 'destino_vivienda'),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.match, declared: 'true' });
  });

  it('reports not_declared when the document lists no uses', () => {
    expect(crossCheck(cip('Rol de avalúo: 2223-21.'), 'usos_de_suelo')).toMatchObject({
      result: CROSS_CHECK_RESULTS.notDeclared,
    });
  });

  it('reports no_case_value when the zone does not say whether housing is allowed', () => {
    expect(
      crossCheck(
        cip('Usos de suelo permitidos: Residencial.'),
        'usos_de_suelo',
        withZone({ residential_allowed: null }),
      ),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.noCaseValue, source_ids: [DOCUMENT_SOURCE_ID] });
  });
});

describe('density cross check', () => {
  it('reads the density when the PDF wraps it apart from its label', () => {
    expect(
      crossCheck(
        cip(
          'h) Densidad neta máxima: según Tabla 2; para',
          'predios de más de 1.000 m2, 1.734 hab/há.',
        ),
        'densidad',
      ),
    ).toEqual({
      item_id: 'densidad',
      field: 'land.prc_zone.max_density_hab_ha',
      result: CROSS_CHECK_RESULTS.match,
      declared: '1734',
      case_value: 1734,
      source_ids: [DOCUMENT_SOURCE_ID, ZONE_SOURCE_ID],
    });
  });

  it('reports a mismatch for another density', () => {
    expect(crossCheck(cip('Densidad máxima: 600 hab/ha.'), 'densidad')).toMatchObject({
      result: CROSS_CHECK_RESULTS.mismatch,
      declared: '600',
    });
  });

  it('reports not_declared when the document has no density', () => {
    expect(crossCheck(cip('Rol de avalúo: 2223-21.'), 'densidad')).toMatchObject({
      result: CROSS_CHECK_RESULTS.notDeclared,
    });
  });

  it('reports no_case_value when the zone has no density', () => {
    expect(
      crossCheck(cip('1.734 hab/ha'), 'densidad', withZone({ max_density_hab_ha: null })),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.noCaseValue });
  });
});

describe('covered households cross check', () => {
  it('matches when the feasibility covers at least the land capacity', () => {
    expect(
      crossCheck(feasibility('Factibilidad otorgada para 150 viviendas.'), 'viviendas_cubiertas'),
    ).toEqual({
      item_id: 'viviendas_cubiertas',
      field: 'land.estimated_capacity_households',
      result: CROSS_CHECK_RESULTS.match,
      declared: '150',
      case_value: 120,
      source_ids: [DOCUMENT_SOURCE_ID, ZONE_SOURCE_ID, AREA_SOURCE_ID],
    });
  });

  it('reports a mismatch when it covers fewer households than the land holds', () => {
    expect(
      crossCheck(feasibility('Factibilidad otorgada para 80 viviendas.'), 'viviendas_cubiertas'),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.mismatch, declared: '80' });
  });

  it('reports not_declared when it does not say how many households it covers', () => {
    expect(crossCheck(feasibility('Agua potable: factible.'), 'viviendas_cubiertas')).toMatchObject(
      { result: CROSS_CHECK_RESULTS.notDeclared },
    );
  });

  it('reports no_case_value when the land has no estimated capacity', () => {
    expect(
      crossCheck(feasibility('Para 150 viviendas.'), 'viviendas_cubiertas', {
        ...LAND,
        estimated_capacity_households: null,
      }),
    ).toMatchObject({ result: CROSS_CHECK_RESULTS.noCaseValue });
  });
});
