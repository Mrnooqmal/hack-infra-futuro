import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Evaluation, Report, Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { DEMO_CIP_AFTER_DIR, REPORT_SCHEMA, REPORTS_DIR } from '../src/constants/case-files.ts';
import { dataPath } from '../src/constants/paths.ts';
import { contractErrors } from '../src/schemas/contracts.ts';
import {
  buildReport,
  citedSourceIds,
  type DeliveryRecord,
} from '../src/services/report-builder.ts';
import {
  buildProcedureRoute,
  procedureSources,
  type TemplateId,
} from '../src/sources/procedure-templates.ts';

const SETTLEMENT_ID = 'cnc2022-0000001';
const LAND_ID = '05109-9999-1';
const RETRIEVED_AT = '2026-12-06T10:00:00.000Z';

const source = (id: string): Source => ({
  id,
  type: 'manual',
  title: `Fuente ficticia ${id}`,
  url: null,
  reference: null,
  excerpt: 'Extracto ficticio',
  data_date: null,
  retrieved_at: RETRIEVED_AT,
});

const CRITERION_SOURCE = source('manual:criterio-ficticio');
const SUMMARY_SOURCE = source('manual:resumen-ficticio');

const evaluation = (recommendation: Evaluation['recommendation']): Evaluation => ({
  settlement_id: SETTLEMENT_ID,
  recommendation,
  criteria: [
    {
      key: 'residential_allowed',
      label: 'Uso residencial permitido en la zona',
      value: true,
      passes: true,
      source_ids: [CRITERION_SOURCE.id],
    },
  ],
  candidates:
    recommendation === 'relocate'
      ? [{ land_id: LAND_ID, score: 70, distance_m: 300, breakdown: [] }]
      : [],
  rules_version: '0.0.0-test',
  generated_at: RETRIEVED_AT,
  coverage: null,
});

const record = (templateId: TemplateId, landId: string | null): DeliveryRecord => {
  const route = buildProcedureRoute(templateId);
  return {
    settlement_id: SETTLEMENT_ID,
    land_id: landId,
    agent_run_id: 'agent-run-test',
    delivery: {
      summary: { text: 'Resumen ficticio', source_ids: [SUMMARY_SOURCE.id] },
      legal_layer: [],
      procedure_route: {
        ...route,
        steps: route.steps.map((step) => ({ ...step, status: 'unknown' as const })),
      },
      missing_data: ['Dato faltante ficticio'],
      drafts: [],
      sources: [SUMMARY_SOURCE, ...procedureSources(route)],
    },
  };
};

const build = (
  recommendation: Evaluation['recommendation'],
  templateId: TemplateId,
  landId: string | null,
): Report =>
  buildReport({
    evaluation: evaluation(recommendation),
    record: record(templateId, landId),
    knownSources: [CRITERION_SOURCE],
    generatedAt: RETRIEVED_AT,
  });

describe('buildReport', () => {
  it('builds a contract-valid relocation report', () => {
    const report = build('relocate', 'fiscal_residential', LAND_ID);
    expect(contractErrors(REPORT_SCHEMA, report)).toEqual([]);
    expect(report.generated_by).toBe('pregenerated');
    expect(report.procedure_route?.template_id).toBe('fiscal_residential');
  });

  it('builds a stay report without land', () => {
    const report = build('stay', 'stay_unknown_ownership', null);
    expect(contractErrors(REPORT_SCHEMA, report)).toEqual([]);
    expect(report.land_id).toBeNull();
  });

  it('includes exactly the cited sources', () => {
    const report = build('relocate', 'fiscal_residential', LAND_ID);
    const { sources, ...body } = report;
    expect(sources.map((item) => item.id)).toEqual(citedSourceIds(body));
    expect(sources.map((item) => item.id)).toContain(CRITERION_SOURCE.id);
  });

  it('drops the route when the evaluation lacks information', () => {
    const report = build('insufficient_information', 'stay_fiscal', null);
    expect(report.procedure_route).toBeNull();
    expect(contractErrors(REPORT_SCHEMA, report)).toEqual([]);
  });

  it('rejects a template that contradicts the evaluation', () => {
    expect(() => build('stay', 'fiscal_residential', LAND_ID)).toThrow(/implies relocate/);
  });

  it('rejects a land that is not a candidate', () => {
    expect(() => build('relocate', 'fiscal_residential', '05109-0000-0')).toThrow(
      /not a candidate/,
    );
  });

  it('rejects a stay report that names a land', () => {
    expect(() => build('stay', 'stay_unknown_ownership', LAND_ID)).toThrow(/must not name land/);
  });

  it('keeps pipeline metadata with the excerpt the agent read', () => {
    const read = { ...CRITERION_SOURCE, url: null, reference: 'Otra', excerpt: 'Pasaje leído' };
    const delivered = record('fiscal_residential', LAND_ID);
    delivered.delivery.sources.push(read);
    const report = buildReport({
      evaluation: evaluation('relocate'),
      record: delivered,
      knownSources: [CRITERION_SOURCE],
      generatedAt: RETRIEVED_AT,
    });
    expect(report.sources.find((item) => item.id === CRITERION_SOURCE.id)).toEqual({
      ...CRITERION_SOURCE,
      excerpt: 'Pasaje leído',
    });
  });

  it('builds the rules engine source from the evaluation when the summary cites it', () => {
    const engineId = 'rules_engine:0.0.0-test:cnc2022-0000001';
    const delivered = record('fiscal_residential', LAND_ID);
    delivered.delivery.summary = { text: 'Cubre 10 de 12 hogares.', source_ids: [engineId] };
    const report = buildReport({
      evaluation: evaluation('relocate'),
      record: delivered,
      knownSources: [CRITERION_SOURCE],
      generatedAt: RETRIEVED_AT,
    });
    const engine = report.sources.find((item) => item.id === engineId);
    expect(engine).toMatchObject({ type: 'rules_engine', reference: SETTLEMENT_ID });
    expect(engine?.excerpt).toContain('Recomendación del motor: trasladar.');
    expect(contractErrors(REPORT_SCHEMA, report)).toEqual([]);
  });

  it('rejects a cited source that is not known', () => {
    expect(() =>
      buildReport({
        evaluation: evaluation('relocate'),
        record: record('fiscal_residential', LAND_ID),
        knownSources: [],
        generatedAt: RETRIEVED_AT,
      }),
    ).toThrow(/manual:criterio-ficticio/);
  });
});

const SAVED_REPORT_DIRS = [dataPath(...REPORTS_DIR), dataPath(...DEMO_CIP_AFTER_DIR, 'reports')];

const reportFiles = SAVED_REPORT_DIRS.filter((dir) => existsSync(dir)).flatMap((dir) =>
  readdirSync(dir).map((file) => join(dir, file)),
);

describe.runIf(reportFiles.length > 0)('saved reports', () => {
  it.each(reportFiles)('%s follows the contract and resolves its sources', (file) => {
    const report = JSON.parse(readFileSync(file, 'utf-8')) as Report;
    expect(contractErrors(REPORT_SCHEMA, report)).toEqual([]);
    const { sources, ...body } = report;
    const present = new Set(sources.map((item) => item.id));
    expect(citedSourceIds(body).filter((id) => !present.has(id))).toEqual([]);
  });
});
