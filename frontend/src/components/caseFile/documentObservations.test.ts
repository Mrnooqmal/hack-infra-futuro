import type { DocumentReview, Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import type { DocumentEntry } from './documentModel';
import { buildDocumentObservations } from './documentObservations';

const review = (over: Partial<DocumentReview>): DocumentReview => ({
  checklist_id: 'cip',
  title: 'Certificado de informaciones previas',
  step_ids: ['confirm_residential_use'],
  verdict: 'meets',
  items: [
    {
      id: 'rol',
      requirement: 'Rol',
      expected: '2223-21',
      found: '2223-21',
      result: 'ok',
      check: 'code',
    },
    { id: 'zona', requirement: 'Zona', expected: 'V7', found: 'V7', result: 'ok', check: 'code' },
    {
      id: 'via',
      requirement: 'Vialidad',
      expected: null,
      found: null,
      result: 'not_checked',
      check: 'person',
    },
  ],
  reviewed_at: '2026-12-06T12:00:00-03:00',
  ...over,
});

const doc = (over: Partial<DocumentEntry>): DocumentEntry =>
  ({
    key: 'k',
    documentId: 'd1',
    fileName: 'cip.pdf',
    status: 'ready',
    problem: null,
    version: 1,
    review: review({}),
    ...over,
  }) as DocumentEntry;

const report = {
  procedure_route: {
    template_id: 'fiscal_residential',
    steps: [
      {
        order: 3,
        status: 'met',
        status_note: { text: 'El CIP cumple.', document_id: 'd1' },
      },
    ],
  },
} as unknown as Report;

describe('buildDocumentObservations', () => {
  it('summarizes a meeting document, its person checks and its effect on the route', () => {
    const model = buildDocumentObservations(doc({}), report);
    expect(model.verdict).toContain('los 2 puntos');
    expect(model.personCheck).toContain('Vialidad');
    expect(model.route).toEqual(['Paso 3: Cumplido. El CIP cumple.']);
    expect(model.version).toBeNull();
  });

  it('names the mismatch of a document that does not meet', () => {
    const failing = review({
      verdict: 'does_not_meet',
      items: [
        {
          id: 'rol',
          requirement: 'Rol',
          expected: '2223-21',
          found: '2184-21',
          result: 'mismatch',
          check: 'code',
        },
      ],
    });
    const model = buildDocumentObservations(doc({ review: failing, version: 2 }), null);
    expect(model.verdict).toContain('2184-21');
    expect(model.verdict).toContain('2223-21');
    expect(model.issues).toHaveLength(1);
    expect(model.version).toBe(2);
    expect(model.route).toEqual([]);
  });

  it('marks documents classified by the agent', () => {
    const classified = review({
      identified_by: 'agent',
      identification_note: 'datos propios de un CIP',
    });
    expect(buildDocumentObservations(doc({ review: classified }), null).agent).toContain(
      'datos propios de un CIP',
    );
  });
});
