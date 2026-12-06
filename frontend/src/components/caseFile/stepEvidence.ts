import type { Report } from '@hif/contracts';
import {
  applyDocumentVerdicts,
  bestDocumentFor,
  type ReviewedDocument,
} from '../../services/reportVerdicts';
import { isInProgress, type DocumentEntry } from './documentModel';

export type StepEvidenceKind =
  'met' | 'observations' | 'does_not_meet' | 'reviewing' | 'wrong_step' | 'no_verdict';

export type StepEvidence = { kind: StepEvidenceKind; doc: DocumentEntry };

export type EvidenceMessageKey = StepEvidenceKind | 'risk_locked';

const KINDS_HELD_BY_RISK: StepEvidenceKind[] = ['met', 'observations'];

export const evidenceMessageKey = (
  kind: StepEvidenceKind,
  riskLocked: boolean,
): EvidenceMessageKey => (riskLocked && KINDS_HELD_BY_RISK.includes(kind) ? 'risk_locked' : kind);

const VERDICT_KINDS: Record<string, StepEvidenceKind> = {
  meets: 'met',
  meets_with_observations: 'observations',
  does_not_meet: 'does_not_meet',
};

export const reviewedDocuments = (docs: DocumentEntry[]): ReviewedDocument[] =>
  docs.flatMap((doc) =>
    doc.documentId && doc.review && doc.status === 'ready' && !doc.problem
      ? [{ documentId: doc.documentId, sourceId: doc.sourceId, review: doc.review }]
      : [],
  );

const latestFirst = (a: DocumentEntry, b: DocumentEntry) =>
  (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');

const uploadedFor = (docs: DocumentEntry[], stepId: string): StepEvidence | null => {
  const doc = docs
    .filter((item) => item.stepId === stepId && !item.problem && item.status !== 'failed')
    .sort(latestFirst)[0];
  if (!doc) return null;
  if (isInProgress(doc)) return { kind: 'reviewing', doc };
  if (!doc.review) return { kind: 'no_verdict', doc };
  return doc.review.step_ids.includes(stepId) ? null : { kind: 'wrong_step', doc };
};

export const evidenceForStep = (
  docs: DocumentEntry[],
  stepId: string | undefined,
): StepEvidence | null => {
  if (!stepId) return null;
  const pending = uploadedFor(docs, stepId);
  if (pending?.kind === 'reviewing') return pending;
  const best = bestDocumentFor(stepId, reviewedDocuments(docs));
  const doc = best && docs.find((item) => item.documentId === best.documentId);
  const kind = best && VERDICT_KINDS[best.review.verdict];
  return doc && kind ? { kind, doc } : pending;
};

export const withDocumentEvidence = (
  report: Report,
  docs: DocumentEntry[],
): { report: Report; changed: boolean } => applyDocumentVerdicts(report, reviewedDocuments(docs));
