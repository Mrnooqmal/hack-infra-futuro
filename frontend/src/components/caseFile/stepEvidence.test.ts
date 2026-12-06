import type { DocumentReview, Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import type { DocumentEntry } from './documentModel';
import { evidenceForStep, evidenceMessageKey, withDocumentEvidence } from './stepEvidence';

const review = (verdict: DocumentReview['verdict'], stepIds: string[]): DocumentReview => ({
  checklist_id: stepIds.length > 0 ? 'cip' : null,
  title: 'Certificado de informaciones previas',
  step_ids: stepIds,
  verdict,
  items: [],
  reviewed_at: '2026-12-06T10:00:00-03:00',
});

const doc = (over: Partial<DocumentEntry>): DocumentEntry => ({
  key: over.documentId ?? 'k',
  documentId: 'd1',
  fileName: 'cip.pdf',
  sizeBytes: 100,
  status: 'ready',
  problem: null,
  serverMessage: null,
  extraction: 'text',
  pages: 1,
  updatedAt: '2026-12-06T10:00:00-03:00',
  review: null,
  sourceId: 'uploaded_document:d1',
  stepId: null,
  batchId: null,
  addedAt: 0,
  version: 1,
  replacesDocumentId: null,
  ...over,
});

describe('evidenceForStep', () => {
  it('marks the step met when a document meets it', () => {
    const docs = [doc({ review: review('meets', ['confirm_residential_use']) })];
    expect(evidenceForStep(docs, 'confirm_residential_use')?.kind).toBe('met');
    expect(evidenceForStep(docs, 'building_permit')).toBeNull();
  });

  it('reports observations when the document meets with observations', () => {
    const docs = [doc({ review: review('meets_with_observations', ['confirm_residential_use']) })];
    expect(evidenceForStep(docs, 'confirm_residential_use')?.kind).toBe('observations');
  });

  it('reports a document that does not meet the step', () => {
    const docs = [doc({ review: review('does_not_meet', ['confirm_residential_use']) })];
    expect(evidenceForStep(docs, 'confirm_residential_use')?.kind).toBe('does_not_meet');
  });

  it('tells when a document uploaded for a step belongs elsewhere', () => {
    const docs = [doc({ stepId: 'building_permit', review: review('unidentified', []) })];
    expect(evidenceForStep(docs, 'building_permit')?.kind).toBe('wrong_step');
  });

  it('shows a document still in review for its step', () => {
    const docs = [doc({ stepId: 'building_permit', status: 'processing' })];
    expect(evidenceForStep(docs, 'building_permit')?.kind).toBe('reviewing');
  });

  it('prefers a meeting document over a failing one', () => {
    const docs = [
      doc({
        documentId: 'a',
        sourceId: 'uploaded_document:a',
        review: review('does_not_meet', ['confirm_residential_use']),
      }),
      doc({
        documentId: 'b',
        sourceId: 'uploaded_document:b',
        review: review('meets', ['confirm_residential_use']),
      }),
    ];
    expect(evidenceForStep(docs, 'confirm_residential_use')?.doc.documentId).toBe('b');
  });

  it('ignores steps without id', () => {
    expect(evidenceForStep([doc({})], undefined)).toBeNull();
  });
});

describe('withDocumentEvidence', () => {
  it('applies the contract rules to the route', () => {
    const report = {
      missing_data: [],
      procedure_route: {
        template_id: 'fiscal_residential',
        steps: [
          {
            step_id: 'confirm_residential_use',
            order: 3,
            status: 'unknown',
            evidence_source_ids: [],
          },
          { step_id: 'building_permit', order: 5, status: 'at_risk', evidence_source_ids: [] },
        ],
      },
    } as unknown as Report;
    const docs = [doc({ review: review('meets', ['confirm_residential_use']) })];
    const steps = withDocumentEvidence(report, docs).report.procedure_route?.steps ?? [];
    expect(steps.map((step) => step.status)).toEqual(['met', 'at_risk']);
  });
});

describe('evidenceMessageKey', () => {
  it('says the step stays at risk when a document that meets cannot release a risk-locked step', () => {
    expect(evidenceMessageKey('met', true)).toBe('risk_locked');
    expect(evidenceMessageKey('observations', true)).toBe('risk_locked');
  });

  it('keeps the plain message when the step is not risk-locked', () => {
    expect(evidenceMessageKey('met', false)).toBe('met');
  });

  it('keeps the message of a document that does not meet or is still being reviewed', () => {
    expect(evidenceMessageKey('does_not_meet', true)).toBe('does_not_meet');
    expect(evidenceMessageKey('reviewing', true)).toBe('reviewing');
  });
});
