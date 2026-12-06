import type { Report } from '@hif/contracts';
import { expectedDocumentsFor } from '../../../pipeline/src/sources/procedure-templates.ts';
import { STEP_NOTE_TEXTS } from '../../constants/report-briefing';

type Route = NonNullable<Report['procedure_route']>;
type Step = Route['steps'][number];

export interface RiskLock {
  order: number;
  sourceIds: string[];
}

export interface RouteAnnotationInput {
  route: Route | null;
  stepKeys: string[];
  riskLocks: RiskLock[];
  now: Date;
}

export const riskNote = (lock: RiskLock, now: Date): Step['status_note'] => ({
  text: STEP_NOTE_TEXTS.riskRule,
  source_ids: lock.sourceIds,
  origin: 'risk_rule',
  document_id: null,
  updated_at: now.toISOString(),
});

const lockFor = (step: Step, locks: RiskLock[]): RiskLock | null =>
  step.status === 'at_risk' && step.status_note?.origin !== 'person'
    ? (locks.find((lock) => lock.order === step.order && lock.sourceIds.length > 0) ?? null)
    : null;

const annotateStep = (step: Step, input: RouteAnnotationInput): Step => {
  const stepId = input.stepKeys[step.order - 1] ?? step.step_id;
  const lock = lockFor(step, input.riskLocks);
  return {
    ...step,
    ...(stepId ? { step_id: stepId, expected_documents: expectedDocumentsFor(stepId) } : {}),
    ...(lock ? { status_note: riskNote(lock, input.now) } : {}),
  };
};

export const riskLocksFrom = (route: Route | null, lockedOrders: number[]): RiskLock[] =>
  (route?.steps ?? [])
    .filter((step) => lockedOrders.includes(step.order))
    .map((step) => ({ order: step.order, sourceIds: step.evidence_source_ids }));

export const annotateRoute = (input: RouteAnnotationInput): Route | null =>
  input.route && {
    ...input.route,
    steps: input.route.steps.map((step) => annotateStep(step, input)),
  };

export const isLockedByRiskRule = (step: Step): boolean => step.status_note?.origin === 'risk_rule';
