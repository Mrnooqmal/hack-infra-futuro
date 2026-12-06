import type { DocumentReview, Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { applyDocumentVerdicts, statusForVerdict, type ReviewedDocument } from './reportVerdicts';

type Step = NonNullable<Report['procedure_route']>['steps'][number];

const step = (over: Partial<Step>): Step => ({
  step_id: 'confirm_residential_use',
  order: 3,
  title: 'CIP',
  requirement: 'r',
  responsible: 'DOM',
  legal_basis_source_ids: [],
  status: 'unknown',
  evidence_source_ids: [],
  ...over,
});

const doc = (verdict: DocumentReview['verdict'], id = 'd1'): ReviewedDocument => ({
  documentId: id,
  sourceId: `uploaded_document:${id}`,
  review: {
    checklist_id: 'cip',
    title: 'CIP',
    step_ids: ['confirm_residential_use'],
    verdict,
    items: [],
    reviewed_at: '2026-12-06T10:00:00-03:00',
  },
});

const reportWith = (steps: Step[]) =>
  ({ procedure_route: { template_id: 'fiscal_residential', steps } }) as unknown as Report;

describe('statusForVerdict', () => {
  it('follows the contract rules', () => {
    expect(statusForVerdict(step({}), 'meets')).toBe('met');
    expect(statusForVerdict(step({}), 'meets_with_observations')).toBe('at_risk');
    expect(statusForVerdict(step({}), 'does_not_meet')).toBe('missing');
    expect(statusForVerdict(step({ status: 'met' }), 'does_not_meet')).toBe('met');
    expect(statusForVerdict(step({ status: 'met' }), 'meets_with_observations')).toBe('met');
  });

  it('keeps a risk locked step at risk', () => {
    const locked = step({
      status: 'at_risk',
      status_note: {
        text: 'riesgo',
        source_ids: ['web:x'],
        origin: 'risk_rule',
        document_id: null,
        updated_at: '2026-12-06T10:00:00-03:00',
      },
    });
    expect(statusForVerdict(locked, 'meets')).toBe('at_risk');
  });
});

describe('applyDocumentVerdicts', () => {
  it('uses the best verdict and adds the document as evidence', () => {
    const { report, changed } = applyDocumentVerdicts(reportWith([step({})]), [
      doc('does_not_meet', 'a'),
      doc('meets', 'b'),
    ]);
    const updated = report.procedure_route?.steps[0];
    expect(changed).toBe(true);
    expect(updated?.status).toBe('met');
    expect(updated?.evidence_source_ids).toEqual(['uploaded_document:b']);
  });

  it('is idempotent', () => {
    const first = applyDocumentVerdicts(reportWith([step({})]), [doc('meets')]).report;
    expect(applyDocumentVerdicts(first, [doc('meets')]).changed).toBe(false);
  });

  it('does not change a step confirmed by a person', () => {
    const confirmed = step({
      status: 'missing',
      status_note: {
        text: 'Rechazado',
        source_ids: ['manual:step-confirmation:c1'],
        origin: 'person',
        document_id: null,
        updated_at: '2026-12-06T10:00:00-03:00',
      },
    });
    expect(applyDocumentVerdicts(reportWith([confirmed]), [doc('meets')]).changed).toBe(false);
  });

  it('ignores unidentified documents', () => {
    expect(applyDocumentVerdicts(reportWith([step({})]), [doc('unidentified')]).changed).toBe(
      false,
    );
  });
});
