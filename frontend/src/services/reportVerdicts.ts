import type { DocumentReview, Report } from '@hif/contracts';

type Step = NonNullable<Report['procedure_route']>['steps'][number];
type Verdict = DocumentReview['verdict'];

export type ReviewedDocument = {
  documentId: string;
  sourceId: string | null;
  review: DocumentReview;
};

export type StatusNoteBuilder = (
  step: Step,
  document: ReviewedDocument,
  status: Step['status'],
) => Step['status_note'];

const VERDICT_RANK: Record<Verdict, number> = {
  meets: 3,
  meets_with_observations: 2,
  does_not_meet: 1,
  unidentified: 0,
};

export const isRiskLocked = (step: Step) => step.status_note?.origin === 'risk_rule';

export const isPersonConfirmed = (step: Step) => step.status_note?.origin === 'person';

export const bestDocumentFor = (
  stepId: string,
  documents: ReviewedDocument[],
): ReviewedDocument | null =>
  documents
    .filter(
      (document) =>
        document.review.verdict !== 'unidentified' && document.review.step_ids.includes(stepId),
    )
    .sort(
      (a, b) =>
        VERDICT_RANK[b.review.verdict] - VERDICT_RANK[a.review.verdict] ||
        b.review.reviewed_at.localeCompare(a.review.reviewed_at) ||
        a.documentId.localeCompare(b.documentId),
    )[0] ?? null;

export const statusForVerdict = (step: Step, verdict: Verdict): Step['status'] => {
  if (isRiskLocked(step)) return 'at_risk';
  if (verdict === 'meets') return 'met';
  if (verdict === 'meets_with_observations') return 'at_risk';
  return step.status === 'met' ? 'met' : 'missing';
};

const reviewedStep = (
  step: Step,
  document: ReviewedDocument,
  buildNote: StatusNoteBuilder | null,
): Step => {
  const status = statusForVerdict(step, document.review.verdict);
  const evidence = document.sourceId
    ? [...new Set([...step.evidence_source_ids, document.sourceId])]
    : step.evidence_source_ids;
  const note = buildNote ? buildNote(step, document, status) : step.status_note;
  return { ...step, status, evidence_source_ids: evidence, status_note: note };
};

const sameStep = (a: Step, b: Step) =>
  a.status === b.status &&
  a.evidence_source_ids.length === b.evidence_source_ids.length &&
  a.status_note?.text === b.status_note?.text;

export const applyDocumentVerdicts = (
  report: Report,
  documents: ReviewedDocument[],
  buildNote: StatusNoteBuilder | null = null,
): { report: Report; changed: boolean } => {
  const route = report.procedure_route;
  if (!route || documents.length === 0) return { report, changed: false };
  let changed = false;
  const steps = route.steps.map((step) => {
    const document =
      step.step_id && !isPersonConfirmed(step) ? bestDocumentFor(step.step_id, documents) : null;
    if (!document) return step;
    const next = reviewedStep(step, document, buildNote);
    if (sameStep(step, next)) return step;
    changed = true;
    return next;
  });
  return changed
    ? { report: { ...report, procedure_route: { ...route, steps } }, changed }
    : { report, changed };
};
