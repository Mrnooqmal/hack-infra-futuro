import type { Land, Settlement, Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { buildCaseInput } from '../../src/services/case-file-agent/case-input';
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

const KNOWN = [
  source('minvu_catastro:cnc2022-510930', 'minvu_catastro'),
  source('sii_mapas:05109-2184-21', 'sii_mapas'),
  source('bienes_nacionales:05109-2184-21', 'bienes_nacionales'),
  source('prc:05109:V7', 'prc'),
  source('web:riesgo-ficticio', 'web'),
  source('sii_mapas:otro-terreno', 'sii_mapas'),
];

const input = () =>
  buildCaseInput({
    settlement: SETTLEMENT,
    land: LAND,
    route: FICTIONAL_ROUTE,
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
});
