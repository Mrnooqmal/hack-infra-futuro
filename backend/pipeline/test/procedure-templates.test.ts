import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CACHE_DIR, dataPath } from '../src/constants/paths.ts';
import { contractErrors } from '../src/schemas/contracts.ts';
import { documentArticleSources } from '../src/services/procedure-document-sources.ts';
import {
  articleSource,
  excerptOf,
  findArticle,
  parseLeyChileId,
  readCachedNorm,
  type LegalArticleRef,
} from '../src/services/ley-chile-articles.ts';
import {
  applyRiskRule,
  buildProcedureRoute,
  procedureTemplates,
  type TemplateId,
} from '../src/sources/procedure-templates.ts';

const TEMPLATE_IDS: TemplateId[] = [
  'fiscal_residential',
  'fiscal_non_residential',
  'stay_fiscal',
  'stay_unknown_ownership',
];
const CITED_ID = /^(?:ley_chile:\d+:art[0-9a-z_]+|uploaded_document:[a-z0-9-]+-art[0-9.]+)$/;
const ROUTE_SCHEMA = 'report.schema.json#/properties/procedure_route';
const SOURCE_SCHEMA = 'source.schema.json';

const stepEntries = Object.entries(procedureTemplates.steps);
const sourceIds = new Set(procedureTemplates.sources.map((source) => source.id));

describe('procedure templates', () => {
  it('defines exactly the four contract templates', () => {
    expect(Object.keys(procedureTemplates.templates).sort()).toEqual([...TEMPLATE_IDS].sort());
  });

  it.each(TEMPLATE_IDS)('builds a contract-valid route for %s', (templateId) => {
    const route = buildProcedureRoute(templateId);
    expect(contractErrors(ROUTE_SCHEMA, route)).toEqual([]);
    expect(route.steps.map((step) => step.order)).toEqual(route.steps.map((_, i) => i + 1));
  });

  it.each(stepEntries)('step %s has a legal basis or is marked pending', (_, step) => {
    if (step.legal_basis_status === 'confirmed') {
      expect(step.legal_basis_source_ids.length).toBeGreaterThan(0);
    } else {
      expect(step.legal_basis_source_ids).toEqual([]);
    }
  });

  it.each(stepEntries)('step %s cites only known articles', (_, step) => {
    step.legal_basis_source_ids.forEach((id) => {
      expect(id).toMatch(CITED_ID);
      expect(sourceIds.has(id)).toBe(true);
    });
  });

  it.each(stepEntries)('step %s has a legal term only once confirmed', (_, step) => {
    if (step.legal_term_status === 'pending') {
      expect(step.legal_term_days).toBeNull();
    }
  });

  it('keeps every source valid and with an excerpt', () => {
    procedureTemplates.sources.forEach((source) => {
      expect(contractErrors(SOURCE_SCHEMA, source)).toEqual([]);
      expect(source.excerpt).toBeTruthy();
    });
  });

  it('has one source for each cited article', () => {
    expect([...sourceIds].sort()).toEqual(
      [
        ...Object.keys(procedureTemplates.legal_articles),
        ...Object.keys(procedureTemplates.document_articles),
      ].sort(),
    );
  });

  it('regenerates every uploaded_document source from data/documents', () => {
    const stored = procedureTemplates.sources.filter(
      (source) => source.type === 'uploaded_document',
    );
    expect(documentArticleSources(procedureTemplates)).toEqual(stored);
  });

  it('regenerates the sources without new Croma queries', () => {
    const before = readdirSync(dataPath(...CACHE_DIR)).length;
    documentArticleSources(procedureTemplates);
    Object.keys(procedureTemplates.legal_articles).forEach((id) =>
      readCachedNorm(parseLeyChileId(id).normId),
    );
    expect(readdirSync(dataPath(...CACHE_DIR)).length).toBe(before);
  });

  it.each(
    procedureTemplates.sources
      .filter((source) => source.type === 'ley_chile')
      .map((source) => [source.id, source] as const),
  )('source %s matches the cached Ley Chile text', (id, source) => {
    const norm = readCachedNorm(parseLeyChileId(id).normId);
    const ref = procedureTemplates.legal_articles[id] as LegalArticleRef;
    expect(articleSource(id, ref, norm, procedureTemplates.legal_articles_retrieved_at)).toEqual(
      source,
    );
  });
});

describe('ley chile articles', () => {
  it('parses article ids', () => {
    expect(parseLeyChileId('ley_chile:1176603:art14')).toEqual({
      normId: '1176603',
      article: '14',
    });
    expect(() => parseLeyChileId('manual:dato-faltante')).toThrow();
  });

  it('collapses whitespace and cuts long excerpts at a word boundary', () => {
    expect(excerptOf('  Artículo 1.-\n   texto  ')).toBe('Artículo 1.- texto');
    expect(excerptOf('uno dos tres cuatro', 9)).toBe('uno dos...');
    expect(excerptOf('abcdefghij', 4)).toBe('abcd...');
  });

  it('finds only permanent articles by name', () => {
    const norm = {
      official_url: null,
      articles: [
        { kind: 'Artículo', name: null, text: 'transitorio', transitory: true, version_date: null },
        { kind: 'Artículo', name: '2', text: 'dos', transitory: false, version_date: null },
      ],
    };
    expect(findArticle(norm, '2').text).toBe('dos');
    expect(() => findArticle(norm, '3')).toThrow();
  });
});

type Risk = Parameters<typeof applyRiskRule>[1][number];

const risk = (type: Risk['type'], level: Risk['level']): Risk => ({
  type,
  level,
  source_id: `manual:riesgo-ficticio-${type}`,
});

describe('applyRiskRule', () => {
  it('marks the building permit at_risk in a relocation route with medium wildfire and landslide', () => {
    const { route, lockedStepOrders } = applyRiskRule(buildProcedureRoute('fiscal_residential'), [
      risk('tsunami', 'none'),
      risk('wildfire', 'medium'),
      risk('landslide', 'medium'),
      risk('flood', 'unknown'),
    ]);
    const permit = route.steps.find((step) => step.title === 'Obtener el permiso de edificación');
    expect(lockedStepOrders).toEqual([permit?.order]);
    expect(permit?.status).toBe('at_risk');
    expect(permit?.evidence_source_ids).toEqual([
      'manual:riesgo-ficticio-wildfire',
      'manual:riesgo-ficticio-landslide',
    ]);
  });

  it('prefers the risk area step when the route has one', () => {
    const { route, lockedStepOrders } = applyRiskRule(buildProcedureRoute('stay_fiscal'), [
      risk('wildfire', 'high'),
    ]);
    const riskStep = route.steps.find((step) => step.title.includes('área de riesgo'));
    expect(lockedStepOrders).toEqual([riskStep?.order]);
    expect(route.steps.filter((step) => step.status === 'at_risk')).toHaveLength(1);
  });

  it.each([['low'], ['none'], ['unknown']] as const)(
    'leaves the route unchanged with %s risk',
    (level) => {
      const base = buildProcedureRoute('fiscal_residential');
      const { route, lockedStepOrders } = applyRiskRule(base, [risk('landslide', level)]);
      expect(lockedStepOrders).toEqual([]);
      expect(route).toEqual(base);
    },
  );

  it('ignores risk types the engine does not rule on', () => {
    const { lockedStepOrders } = applyRiskRule(buildProcedureRoute('fiscal_residential'), [
      risk('flood', 'high'),
    ]);
    expect(lockedStepOrders).toEqual([]);
  });
});
