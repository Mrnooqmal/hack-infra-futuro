import type { Land, Settlement, Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { buildCaseInput } from '../../src/services/case-file-agent/case-input';
import {
  reviewCaseDocuments,
  type CaseDocumentText,
} from '../../src/services/case-file-agent/document-review';
import { runCaseFileAgent } from '../../src/services/case-file-agent/run-agent';
import { checkContract } from '../../src/schemas/contracts';
import { fakeLegalResearch } from './fixtures/fake-legal-research';
import { FICTIONAL_ROUTE, FICTIONAL_ROUTE_SOURCES } from './fixtures/fictional-route';
import { scriptedModel, toolUse, type ScriptedTurn } from './fixtures/scripted-model';
import cipFixture from '../case-documents/fixtures/cip-ficticio.json' with { type: 'json' };

const CHECKLISTS = loadDocumentChecklists();
const DOCUMENT_SOURCE_ID = 'uploaded_document:cnc2022-510994-cip-ficticio';

const cipText = [
  cipFixture.watermark,
  cipFixture.title,
  ...cipFixture.sections.flatMap((section) => [section.heading ?? '', ...section.lines]),
].join('\n');

const cipDocument = (text: string = cipText): CaseDocumentText => ({
  slug: 'cnc2022-510994-cip-ficticio',
  source_id: DOCUMENT_SOURCE_ID,
  title: 'Certificado de informaciones previas (documento ficticio de demostración)',
  text,
  retrieved_at: '2026-12-06T08:00:00.000Z',
});

const LAND: Land = {
  id: '05109-2223-21',
  rol: '2223-21',
  commune: 'Viña del Mar',
  area_m2: 1567,
  vacant: { value: true, source_id: 'sii_mapas:05109-2223-21' },
  prc_zone: {
    code: 'V7',
    residential_allowed: true,
    max_density_hab_ha: 1734,
    source_id: 'prc:05109:V7',
  },
  risks: [
    { type: 'wildfire', level: 'medium', source_id: 'web:serviu-riesgo-incendios-amv' },
    { type: 'landslide', level: 'medium', source_id: 'web:sernageomin-remociones-2005' },
  ],
  services: {},
  legal_evidence: [],
  source_ids: ['bienes_nacionales:05109-2223-21'],
};

const review = (land: Land | null = LAND, document: CaseDocumentText = cipDocument()) =>
  reviewCaseDocuments([document], CHECKLISTS, land);

const crossCheck = (land: Land, itemId: string, document?: CaseDocumentText) =>
  review(land, document)?.documents[0]?.cross_checks.find((check) => check.item_id === itemId);

describe('document checklists for the case file agent', () => {
  it('adds nothing when the case has no uploaded documents', () => {
    expect(reviewCaseDocuments([], CHECKLISTS, LAND)).toBeNull();
  });

  it('identifies the CIP by identify_by and flags it as fictional', () => {
    const result = review();
    expect(result?.checklists).toBe(CHECKLISTS);
    expect(result?.documents[0]).toMatchObject({ checklist_id: 'cip', marked_fictional: true });
  });

  it('matches the declared rol and zone against the land, citing both sources', () => {
    expect(crossCheck(LAND, 'rol')).toEqual({
      item_id: 'rol',
      field: 'land.rol',
      result: 'match',
      declared: '2223-21',
      case_value: '2223-21',
      source_ids: [DOCUMENT_SOURCE_ID, 'sii_mapas:05109-2223-21'],
    });
    expect(crossCheck(LAND, 'zona_prc')).toMatchObject({
      result: 'match',
      declared: 'V7',
      case_value: 'V7',
      source_ids: [DOCUMENT_SOURCE_ID, 'prc:05109:V7'],
    });
  });

  it('reports a mismatch when the certificate names another rol or zone', () => {
    const other = {
      ...LAND,
      rol: '2184-21',
      prc_zone: { code: 'EE-2', residential_allowed: false },
    };
    expect(crossCheck(other, 'rol')).toMatchObject({ result: 'mismatch', declared: '2223-21' });
    expect(crossCheck(other, 'zona_prc')).toMatchObject({
      result: 'mismatch',
      declared: 'V7',
      case_value: 'EE2',
      source_ids: [DOCUMENT_SOURCE_ID],
    });
  });

  it('reports not_declared when the certificate omits the rol or the zone', () => {
    const bare = cipDocument(
      'Certificado de informaciones previas\nDocumento sin datos del predio.',
    );
    expect(crossCheck(LAND, 'rol', bare)).toMatchObject({
      result: 'not_declared',
      source_ids: ['sii_mapas:05109-2223-21'],
    });
    expect(crossCheck(LAND, 'zona_prc', bare)).toMatchObject({ result: 'not_declared' });
  });

  it('gives land.risks only as reference, never as the PRC risk areas', () => {
    expect(crossCheck(LAND, 'riesgo')).toMatchObject({
      result: 'reference_only',
      declared: null,
      source_ids: ['web:serviu-riesgo-incendios-amv', 'web:sernageomin-remociones-2005'],
    });
    expect(crossCheck(LAND, 'riesgo')?.note).toContain('no de las áreas de riesgo del PRC');
  });

  it('checks by code only the items with a cross check and leaves the rest to the agent', () => {
    const ids = review()?.documents[0]?.cross_checks.map((check) => check.item_id);
    expect(ids).toEqual([
      'emisor_fecha_numero',
      'emisor_fecha_numero',
      'emisor_fecha_numero',
      'rol',
      'zona_prc',
      'usos_de_suelo',
      'densidad',
      'riesgo',
    ]);
  });

  it('finds the issuer, date and number of the real fictional CIP, citing the document', () => {
    const identity = review()?.documents[0]?.cross_checks.filter(
      (check) => check.item_id === 'emisor_fecha_numero',
    );
    expect(identity).toEqual([
      expect.objectContaining({
        field: 'document.issuer',
        result: 'present',
        declared: 'Dirección de Obras Municipales',
        source_ids: [DOCUMENT_SOURCE_ID],
      }),
      expect.objectContaining({
        field: 'document.date',
        result: 'present',
        declared: '6 de diciembre de 2026',
        source_ids: [DOCUMENT_SOURCE_ID],
      }),
      expect.objectContaining({
        field: 'document.number',
        result: 'present',
        declared: '0000/2026',
        source_ids: [DOCUMENT_SOURCE_ID],
      }),
    ]);
  });

  it('reports not_declared when the certificate has no issuer, date or number', () => {
    const bare = cipDocument('Certificado de informaciones previas\nRol de avalúo: 2223-21.');
    const identity = review(LAND, bare)?.documents[0]?.cross_checks.filter(
      (check) => check.item_id === 'emisor_fecha_numero',
    );
    expect(identity?.map((check) => [check.result, check.declared, check.source_ids])).toEqual([
      ['not_declared', null, []],
      ['not_declared', null, []],
      ['not_declared', null, []],
    ]);
  });

  it('cites the document with the lines it compared, as a valid source', () => {
    const [source] = review()?.sources ?? [];
    expect(checkContract('source', source as Source).valid).toBe(true);
    expect(source?.excerpt).toContain('Rol de avalúo: 2223-21.');
    expect(source?.excerpt).toContain('Zona o subzona del Plan Regulador Comunal: Zona V 7.');
    expect(source?.excerpt).toContain('DOCUMENTO FICTICIO PARA DEMOSTRACIÓN');
    expect(source?.excerpt).toContain('Fecha de emisión: 6 de diciembre de 2026');
    expect(source?.excerpt).toContain('N° 0000/2026');
  });

  it.each([
    ['bienes_nacionales', 'Ficha del inmueble fiscal\nRol: 2223-21. Fisco de Chile.'],
    ['dominio_vigente', 'Certificado de dominio vigente\nRol 2223-21. Fisco de Chile.'],
    [
      'factibilidad_sanitaria',
      'Certificado de factibilidad de dación de servicios de agua potable y alcantarillado',
    ],
    [
      'permiso_edificacion',
      'Permiso de edificación N° 0001/2026\nCertificado de informaciones previas N° 0000/2026',
    ],
  ])('identifies a %s by the first checklist term in the text', (checklistId, text) => {
    expect(review(LAND, cipDocument(text))?.documents[0]?.checklist_id).toBe(checklistId);
  });

  it('crosses the declared rol of any identified document with the land', () => {
    const deed = cipDocument('Certificado de dominio vigente\nRol 2184-21. Fisco de Chile.');
    expect(crossCheck(LAND, 'rol', deed)).toMatchObject({
      result: 'mismatch',
      declared: '2184-21',
      case_value: '2223-21',
    });
  });

  it('does not identify a document that matches no checklist', () => {
    const memo = cipDocument('Oficio ordinario sobre factibilidad sanitaria. Rol 2223-21.');
    expect(review(LAND, memo)?.documents[0]).toMatchObject({
      checklist_id: null,
      marked_fictional: false,
      cross_checks: [],
    });
  });

  it('keeps only the document identity checks when the case has no land', () => {
    const checks = review(null)?.documents[0]?.cross_checks ?? [];
    expect(checks.map((check) => check.field)).toEqual([
      'document.issuer',
      'document.date',
      'document.number',
    ]);
  });
});

const SETTLEMENT: Settlement = {
  id: 'cnc2022-510994',
  name: 'Campamento ficticio',
  commune: 'Viña del Mar',
  households: 88,
  land_ownership: 'unknown',
  fiscal_land_ids: [],
  risks: [],
  eviction_rulings: [],
  policy_status: 'unknown',
  source_ids: ['minvu_catastro:cnc2022-510994'],
};

const RETRIEVED_AT = '2026-12-06T08:00:00.000Z';

const known = (id: string, type: Source['type'], excerpt?: string): Source => ({
  id,
  type,
  title: `Fuente ficticia ${id}`,
  retrieved_at: RETRIEVED_AT,
  ...(excerpt ? { excerpt } : {}),
});

const caseInput = () =>
  buildCaseInput({
    settlement: SETTLEMENT,
    land: LAND,
    evaluation: null,
    route: FICTIONAL_ROUTE,
    lockedStepOrders: [],
    routeSources: FICTIONAL_ROUTE_SOURCES,
    availableNorms: [],
    availableDocuments: [{ slug: 'cnc2022-510994-cip-ficticio', title: 'CIP ficticio' }],
    knownSources: [
      known('sii_mapas:05109-2223-21', 'sii_mapas'),
      known('prc:05109:V7', 'prc'),
      known('uploaded_document:oguc-art1.4.4', 'uploaded_document', 'Artículo 1.4.4 ficticio.'),
      known('uploaded_document:lguc-art65', 'uploaded_document', 'Artículo 65 ficticio.'),
      known('web:serviu-riesgo-incendios-amv', 'web'),
      known('web:sernageomin-remociones-2005', 'web'),
      known('sii_mapas:otro-terreno', 'sii_mapas'),
    ],
    caseDocuments: [cipDocument()],
    documentChecklists: CHECKLISTS,
    runId: 'run-ficticio-cip',
    reportId: 'report-ficticio-cip',
  });

const deliveredTurns: ScriptedTurn[] = [
  {
    content: [
      toolUse('t1', 'entregar_ficha', {
        summary: {
          text: 'El certificado cargado es un documento ficticio de demostración; su rol y su zona coinciden con el terreno.',
          source_ids: [DOCUMENT_SOURCE_ID, 'sii_mapas:05109-2223-21', 'prc:05109:V7'],
        },
        legal_layer: [],
        route_review: [
          {
            order: 1,
            status: 'at_risk',
            evidence_source_ids: [DOCUMENT_SOURCE_ID, 'uploaded_document:oguc-art1.4.4'],
          },
          { order: 2, status: 'unknown', evidence_source_ids: [] },
        ],
        missing_data: [
          'Certificado de informaciones previas real de la DOM de Viña del Mar con las áreas de riesgo del PRC, para el paso 1.',
        ],
      }),
    ],
    stop_reason: 'tool_use',
  },
  { content: [{ type: 'text', text: 'Entregada.' }], stop_reason: 'end_turn' },
];

describe('case input with an uploaded CIP', () => {
  it('sends the checklists and the code cross checks to the agent', () => {
    const context = caseInput().case_context as { case_documents?: unknown };
    expect(context.case_documents).toMatchObject({
      checklists: { cip: { identify_by: CHECKLISTS.cip?.identify_by } },
      documents: [{ checklist_id: 'cip', marked_fictional: true }],
    });
  });

  it('knows the checklist sources and the compared lines of the document', () => {
    const ids = caseInput().known_sources.map((source) => source.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'uploaded_document:oguc-art1.4.4',
        'uploaded_document:lguc-art65',
        DOCUMENT_SOURCE_ID,
      ]),
    );
    expect(ids).not.toContain('sii_mapas:otro-terreno');
  });

  it('accepts a delivery that cites the document and the checklist item', async () => {
    const model = scriptedModel(deliveredTurns);
    const { run, delivery } = await runCaseFileAgent(caseInput(), {
      client: model.client,
      config: {
        reportModel: 'claude-opus-5-5',
        effort: 'medium',
        maxToolCalls: 5,
        maxCostUsd: 1,
        maxTokens: 16_000,
      },
      systemPrompt: 'Prompt ficticio.',
      port: fakeLegalResearch(),
      now: () => new Date(RETRIEVED_AT),
    });
    expect(run.status).toBe('completed');
    expect(delivery?.procedure_route?.steps[0]).toMatchObject({ status: 'at_risk' });
    expect(JSON.stringify(model.requests[0]?.messages)).toContain('reference_only');
    expect(JSON.stringify(model.requests[0]?.messages)).toContain('0000/2026');
  });
});
