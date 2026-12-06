import type { Evaluation } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { checkContract } from '../../src/schemas/contracts';
import { assembleReport } from '../../src/services/report-worker/report-assembler';
import { selectTemplate } from '../../src/services/report-worker/route-selection';
import { procedureRouteCatalog } from '../../src/services/report-worker/route-catalog';
import { fictionalCase } from './fixtures/case-data';
import { WORKER_NOW } from './fixtures/worker';

const base = () => {
  const data = fictionalCase();
  const { route, sources } = procedureRouteCatalog.build('fiscal_residential', []);
  return {
    data,
    route,
    input: {
      reportId: 'report-x',
      landId: data.land?.id ?? null,
      evaluation: data.evaluation,
      route,
      delivery: null,
      agentStatus: 'failed' as const,
      agentRunId: 'run-report-x',
      knownSources: [...sources, ...data.sources],
      now: WORKER_NOW,
    },
  };
};

describe('assembleReport', () => {
  it('copies the evaluation fields into the report', () => {
    const { input, data } = base();
    const report = assembleReport(input);
    expect(report).toMatchObject({
      recommendation: data.evaluation.recommendation,
      criteria: data.evaluation.criteria,
      coverage: data.evaluation.coverage,
      rules_version: data.evaluation.rules_version,
      generated_by: 'live',
    });
    expect(checkContract('report', report).valid).toBe(true);
  });

  it('includes a source for every id the report cites', () => {
    const report = assembleReport(base().input);
    const ids = new Set(report.sources.map((source) => source.id));
    expect(ids.has('manual:dato-faltante')).toBe(true);
    expect(ids.has('prc:05109:ZONA-EJEMPLO')).toBe(true);
  });

  it('declares cited sources that are not in the published data', () => {
    const { input } = base();
    const report = assembleReport({ ...input, knownSources: [] });
    expect(report.missing_data.at(-1)).toContain('no están en los datos publicados');
  });

  it('keeps coverage null for a stay recommendation', () => {
    const { input, data } = base();
    const evaluation: Evaluation = { ...data.evaluation, recommendation: 'stay', coverage: null };
    const report = assembleReport({ ...input, evaluation });
    expect(report.coverage).toBeNull();
    expect(checkContract('report', report).valid).toBe(true);
  });
});

describe('selectTemplate', () => {
  const { data } = base();
  const evaluation = (recommendation: Evaluation['recommendation']): Evaluation => ({
    ...data.evaluation,
    recommendation,
  });

  it('picks the stay template by land ownership', () => {
    const fiscal = { ...data.settlement, land_ownership: 'fiscal' as const };
    expect(selectTemplate(evaluation('stay'), fiscal, null)).toBe('stay_fiscal');
    expect(selectTemplate(evaluation('stay'), data.settlement, null)).toBe(
      'stay_unknown_ownership',
    );
  });

  it('picks the relocation template by the residential block of the candidate', () => {
    expect(selectTemplate(evaluation('relocate'), data.settlement, data.land)).toBe(
      'fiscal_residential',
    );
    const blocked: Evaluation = {
      ...evaluation('relocate'),
      candidates: data.evaluation.candidates.map((candidate) => ({
        ...candidate,
        blocking_issues: ['residential_not_allowed'],
      })),
    };
    expect(selectTemplate(blocked, data.settlement, data.land)).toBe('fiscal_non_residential');
  });

  it('has no route when the land is not among the candidates', () => {
    expect(
      selectTemplate(evaluation('relocate'), data.settlement, {
        ...(data.land as NonNullable<typeof data.land>),
        id: 'terreno-fuera-del-ranking',
      }),
    ).toBeNull();
  });

  it('has no route without land or with insufficient information', () => {
    expect(selectTemplate(evaluation('relocate'), data.settlement, null)).toBeNull();
    expect(
      selectTemplate(evaluation('insufficient_information'), data.settlement, data.land),
    ).toBeNull();
  });
});
