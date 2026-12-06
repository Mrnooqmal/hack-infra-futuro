import type { Report } from '@hif/contracts';
import { isInProgress, type DocumentEntry } from './documentModel';

export type StepEvidenceKind = 'met' | 'reviewing' | 'does_not_meet' | 'wrong_step' | 'no_verdict';

export type StepEvidence = { kind: StepEvidenceKind; doc: DocumentEntry };

const PRIORITY: StepEvidenceKind[] = [
  'met',
  'reviewing',
  'does_not_meet',
  'no_verdict',
  'wrong_step',
];

const MEETS = new Set(['meets', 'meets_with_observations']);

const kindFor = (doc: DocumentEntry, stepId: string): StepEvidenceKind | null => {
  if (doc.problem || doc.status === 'failed') return null;
  const review = doc.review;
  if (review?.step_ids.includes(stepId)) {
    return MEETS.has(review.verdict) ? 'met' : 'does_not_meet';
  }
  if (doc.stepId !== stepId) return null;
  if (isInProgress(doc)) return 'reviewing';
  return review ? 'wrong_step' : 'no_verdict';
};

const latestFirst = (a: DocumentEntry, b: DocumentEntry) =>
  (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');

export const evidenceForStep = (
  docs: DocumentEntry[],
  stepId: string | undefined,
): StepEvidence | null => {
  if (!stepId) return null;
  const found = [...docs]
    .sort(latestFirst)
    .flatMap((doc) => {
      const kind = kindFor(doc, stepId);
      return kind ? [{ kind, doc }] : [];
    })
    .sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind));
  return found[0] ?? null;
};

export const withDocumentEvidence = (report: Report, docs: DocumentEntry[]): Report =>
  report.procedure_route
    ? {
        ...report,
        procedure_route: {
          ...report.procedure_route,
          steps: report.procedure_route.steps.map((step) =>
            evidenceForStep(docs, step.step_id)?.kind === 'met' ? { ...step, status: 'met' } : step,
          ),
        },
      }
    : report;
