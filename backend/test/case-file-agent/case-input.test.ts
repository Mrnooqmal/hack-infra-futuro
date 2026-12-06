import type { Evaluation, Land, Settlement, Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { buildCaseInput } from '../../src/services/case-file-agent/case-input';
import { checkContract } from '../../src/schemas/contracts';
import {
  FICTIONAL_ROUTE,
  FICTIONAL_ROUTE_SOURCES,
  ROUTE_BASIS_ID,
} from './fixtures/fictional-route';

const RETRIEVED_AT = '2026-12-05T22:00:00-03:00';

const source = (id: string, type: Source['type']): Source => ({
  id,
  type,
  title: `Fuente ficticia ${id}`,
  retrieved_at: RETRIEVED_AT,
});

const SETTLEMENT: Settlement = {
  id: 'cnc2022-510930',
  name: 'Campamento de prueba',
  commune: 'Viña del Mar',
  households: 1647,
  land_ownership: 'unknown',
  fiscal_land_ids: [],
  prc_zone: { code: 'V7', residential_allowed: true, source_id: 'prc:05109:V7' },
  risks: [{ type: 'wildfire', level: 'high', source_id: 'web:riesgo-ficticio' }],
  eviction_rulings: [
    {
      source_id: 'court_ruling:ca-valparaiso:1-2025',
      confirmed_by_human: true,
      confirmed_by: 'P2',
    },
    { source_id: 'court_ruling:ca-valparaiso:2-2025', confirmed_by_human: false },
  ],
  policy_status: 'unknown',
  source_ids: ['minvu_catastro:cnc2022-510930'],
};

const LAND: Land = {
  id: '05109-2184-21',
  rol: '2184-21',
  commune: 'Viña del Mar',
  address: 'DIRECCION FICTICIA',
  area_m2: 8485.38,
  vacant: { value: true, source_id: 'sii_mapas:05109-2184-21' },
  prc_zone: { code: 'V7', residential_allowed: true, max_density_hab_ha: 1734 },
  estimated_capacity_households: 368,
  risks: [],
  services: {},
  legal_evidence: [],
  source_ids: ['bienes_nacionales:05109-2184-21'],
};

const candidate = (
  landId: string,
  blockingIssues: NonNullable<Evaluation['candidates'][number]['blocking_issues']>,
): Evaluation['candidates'][number] => ({
  land_id: landId,
  score: blockingIssues.length > 0 ? 0 : 50,
  distance_m: 100,
  breakdown: [],
  blocking_issues: blockingIssues,
});

const EVALUATION: Evaluation = {
  settlement_id: SETTLEMENT.id,
  recommendation: 'relocate',
  criteria: [],
  candidates: [candidate(LAND.id, []), candidate('05109-0000-1', ['not_vacant'])],
  rules_version: '0.0.0-ficticia',
  generated_at: RETRIEVED_AT,
  coverage: {
    households: 1647,
    covered_households: 368,
    gap_households: 1279,
    candidates_without_capacity: 0,
    status: 'partial',
  },
};

const ENGINE_ID = 'rules_engine:0.0.0-ficticia:cnc2022-510930';

const LAND_WITH_ZONE_SOURCE: Land = {
  ...LAND,
  prc_zone: { code: 'V7', residential_allowed: true, source_id: 'prc:05109:V7' },
};

const KNOWN = [
  source('minvu_catastro:cnc2022-510930', 'minvu_catastro'),
  source('sii_mapas:05109-2184-21', 'sii_mapas'),
  source('bienes_nacionales:05109-2184-21', 'bienes_nacionales'),
  source('prc:05109:V7', 'prc'),
  source('web:riesgo-ficticio', 'web'),
  source('sii_mapas:otro-terreno', 'sii_mapas'),
];

const input = (land: Land = LAND, evaluation: Evaluation | null = EVALUATION) =>
  buildCaseInput({
    settlement: SETTLEMENT,
    land,
    evaluation,
    route: FICTIONAL_ROUTE,
    lockedStepOrders: [],
    routeSources: FICTIONAL_ROUTE_SOURCES,
    availableNorms: [],
    availableDocuments: [{ slug: 'ordenanza-prc-vina', title: 'Ordenanza ficticia' }],
    knownSources: KNOWN,
    runId: 'run-ficticio',
    reportId: 'cnc2022-510930',
  });

describe('case input', () => {
  it('sends only confirmed eviction rulings and never who confirmed them', () => {
    const context = JSON.stringify(input().case_context);
    expect(context).toContain('court_ruling:ca-valparaiso:1-2025');
    expect(context).not.toContain('court_ruling:ca-valparaiso:2-2025');
    expect(context).not.toContain('confirmed_by');
    expect(context).not.toContain('DIRECCION FICTICIA');
  });

  it('knows the route sources and only the sources the case references', () => {
    const ids = input().known_sources.map((item) => item.id);
    expect(ids).toContain(ROUTE_BASIS_ID);
    expect(ids).toContain('sii_mapas:05109-2184-21');
    expect(ids).toContain('web:riesgo-ficticio');
    expect(ids).not.toContain('sii_mapas:otro-terreno');
  });

  it('builds draft facts with the source that backs each one and no address', () => {
    const facts = input().draft_facts ?? {};
    expect(facts).toMatchObject({
      settlement_households: { value: '1647', source_id: 'minvu_catastro:cnc2022-510930' },
      settlement_zone: { value: 'V7', source_id: 'prc:05109:V7' },
      land_rol: { value: '2184-21', source_id: 'sii_mapas:05109-2184-21' },
      land_fiscal: { source_id: 'bienes_nacionales:05109-2184-21' },
    });
    expect(facts.land_zone).toBeUndefined();
    expect(JSON.stringify(facts)).not.toContain('DIRECCION FICTICIA');
    const known = new Set(input().known_sources.map((item) => item.id));
    expect(Object.values(facts).every((fact) => known.has(fact.source_id))).toBe(true);
  });

  it('adds the engine recommendation and coverage as numbers from the evaluation', () => {
    expect(input().case_context.engine).toEqual({
      recommendation: 'relocate',
      rules_version: '0.0.0-ficticia',
      coverage: {
        households: 1647,
        covered_households: 368,
        missing_households: 1279,
        status: 'partial',
      },
      eligible_candidates: 1,
      source_id: ENGINE_ID,
    });
    expect(input(LAND, null).case_context.engine).toBeNull();
  });

  it('builds coverage facts for the draft that cite the rules engine source', () => {
    const facts = input(LAND_WITH_ZONE_SOURCE).draft_facts ?? {};
    expect(facts).toMatchObject({
      coverage_households: { value: '1647', source_id: ENGINE_ID },
      coverage_covered: { value: '368', source_id: ENGINE_ID },
      coverage_missing: { value: '1279', source_id: ENGINE_ID },
    });
    expect(
      input(LAND_WITH_ZONE_SOURCE, { ...EVALUATION, coverage: null }).draft_facts,
    ).not.toHaveProperty('coverage_households');
  });

  it('knows the rules engine source with the coverage result as its excerpt', () => {
    const engine = input().known_sources.find((item) => item.id === ENGINE_ID);
    expect(engine).toMatchObject({ type: 'rules_engine', reference: 'cnc2022-510930' });
    expect(engine?.excerpt).toContain('cubren 368 de 1647 hogares; faltan 1279');
    expect(engine?.excerpt).toContain('Recomendación del motor: trasladar.');
    expect(engine?.excerpt).toContain('Candidatos elegibles: 1.');
    expect(checkContract('source', engine)).toEqual({ valid: true, errors: [] });
    expect(input(LAND, null).known_sources.some((item) => item.type === 'rules_engine')).toBe(
      false,
    );
  });
});
