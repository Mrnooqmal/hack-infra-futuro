import type { Report, StepConfirmation } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { procedureTemplates } from '../../pipeline/src/sources/procedure-templates.ts';
import { finalizeReport, refreshReport } from '../../src/services/report-updates/finalize-report';
import { riskLocksFrom } from '../../src/services/report-updates/route-annotations';
import { applyStepConfirmations } from '../../src/services/report-updates/step-confirmations';
import {
  baseReport,
  CIP_STEP,
  knownSources,
  LATER,
  NOW,
  publishedReport,
  reviewed,
  stepById,
} from '../report-updates/fixtures';
import { RISK_STEP } from './fixtures';

const confirmation = (
  stepId: string,
  decision: 'confirm' | 'reject',
  confirmedAt = NOW.toISOString(),
  id = `c-${stepId}-${decision}-${confirmedAt}`,
): StepConfirmation => ({
  id,
  settlement_id: 'cnc2022-510994',
  report_id: 'report-1',
  step_id: stepId,
  step_order: 1,
  decision,
  confirmed_by_role: 'Encargado de suelo, SERVIU Valparaíso',
  note: null,
  status_before: 'unknown',
  status_after: decision === 'confirm' ? 'met' : 'missing',
  report_revision: 2,
  confirmed_at: confirmedAt,
  content_hash: 'a'.repeat(64),
});

const confirmed = (decision: 'confirm' | 'reject' = 'confirm'): Report =>
  applyStepConfirmations(baseReport(), [confirmation(CIP_STEP, decision)]);

describe('a step confirmed by a person', () => {
  it('is not changed by a later document verdict', () => {
    const report = confirmed('reject');
    const documents = [reviewed('cip-1', 'meets', [CIP_STEP], LATER.toISOString())];
    const result = refreshReport({ report, documents, knownSources: knownSources(), now: LATER });
    expect(result.changes).toEqual([]);
    expect(stepById(result.report, CIP_STEP).status).toBe('missing');
    expect(stepById(result.report, CIP_STEP).status_note?.origin).toBe('person');
  });

  it('still lets the verdict update the other steps', () => {
    const report = confirmed('reject');
    const documents = [reviewed('own-1', 'meets', ['confirm_fiscal_ownership'])];
    const result = refreshReport({ report, documents, knownSources: knownSources(), now: LATER });
    expect(result.changes.map((change) => change.stepId)).toEqual(['confirm_fiscal_ownership']);
    expect(stepById(result.report, CIP_STEP).status_note?.origin).toBe('person');
  });
});

describe('a new report from the agent', () => {
  const regenerate = (confirmations: StepConfirmation[], documents = [] as never[]) => {
    const published = publishedReport();
    return finalizeReport({
      report: published,
      stepKeys: procedureTemplates.templates.fiscal_residential,
      riskLocks: riskLocksFrom(published.procedure_route, [5]),
      documents,
      confirmations,
      knownSources: knownSources(),
      rulesEngineSource: null,
      now: LATER,
    });
  };

  it('applies the current confirmations on top of the document verdicts', () => {
    const documents = [reviewed('cip-1', 'meets', [CIP_STEP])];
    const report = regenerate([confirmation(CIP_STEP, 'reject')], documents as never);
    expect(stepById(report, CIP_STEP).status).toBe('missing');
    expect(stepById(report, CIP_STEP).status_note?.origin).toBe('person');
    expect(report.revision).toBe(1);
  });

  it('keeps only the latest confirmation of each step', () => {
    const report = regenerate([
      confirmation(CIP_STEP, 'confirm', '2026-12-06T10:00:00.000Z', 'older'),
      confirmation(CIP_STEP, 'reject', '2026-12-06T11:00:00.000Z', 'newer'),
    ]);
    expect(stepById(report, CIP_STEP).status).toBe('missing');
    expect(stepById(report, CIP_STEP).status_note?.source_ids).toEqual([
      'manual:step-confirmation:newer',
    ]);
    expect(report.sources.some((source) => source.id === 'manual:step-confirmation:older')).toBe(
      false,
    );
  });

  it('does not reapply a confirm on a step the risk rule fixes now', () => {
    const report = regenerate([confirmation(RISK_STEP, 'confirm')]);
    expect(stepById(report, RISK_STEP).status_note?.origin).toBe('risk_rule');
    expect(stepById(report, RISK_STEP).status).toBe('at_risk');
  });

  it('reapplies a reject on a step the risk rule fixes', () => {
    const report = regenerate([confirmation(RISK_STEP, 'reject')]);
    expect(stepById(report, RISK_STEP).status).toBe('missing');
    expect(stepById(report, RISK_STEP).status_note?.origin).toBe('person');
  });

  it('ignores a confirmation of a step the route does not have', () => {
    const report = regenerate([confirmation('no_existe', 'confirm')]);
    expect(report.sources.some((source) => source.id.startsWith('manual:step-confirmation:'))).toBe(
      false,
    );
  });

  it('leaves the report as is without confirmations', () => {
    expect(applyStepConfirmations(baseReport(), [])).toEqual(baseReport());
  });
});
