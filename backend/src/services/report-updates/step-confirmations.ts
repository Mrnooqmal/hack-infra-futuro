import type { Report, Source, StepConfirmation } from '@hif/contracts';
import {
  STATUS_AFTER_DECISION,
  STEP_CONFIRMATION_ORIGIN,
  STEP_CONFIRMATION_SOURCE_PREFIX,
  STEP_CONFIRMATION_SOURCE_TYPE,
  STEP_CONFIRMATION_TEXTS,
} from '../../constants/step-confirmations';
import { isLockedByRiskRule } from './route-annotations';

type Route = NonNullable<Report['procedure_route']>;
type Step = Route['steps'][number];

export const confirmationSourceId = (confirmationId: string): string =>
  `${STEP_CONFIRMATION_SOURCE_PREFIX}${confirmationId}`;

export const isConfirmedByPerson = (step: Step): boolean =>
  step.status_note?.origin === STEP_CONFIRMATION_ORIGIN;

export const confirmationSource = (confirmation: StepConfirmation): Source => ({
  id: confirmationSourceId(confirmation.id),
  type: STEP_CONFIRMATION_SOURCE_TYPE,
  title: STEP_CONFIRMATION_TEXTS.sourceTitle(confirmation.decision),
  url: null,
  reference: confirmation.id,
  excerpt: STEP_CONFIRMATION_TEXTS.excerpt(
    confirmation.decision,
    confirmation.confirmed_by_role,
    confirmation.confirmed_at,
    confirmation.content_hash,
  ),
  data_date: null,
  retrieved_at: confirmation.confirmed_at,
});

const confirmedStep = (step: Step, confirmation: StepConfirmation): Step => ({
  ...step,
  status: STATUS_AFTER_DECISION[confirmation.decision],
  status_note: {
    text: STEP_CONFIRMATION_TEXTS.note(confirmation.decision, confirmation.confirmed_by_role),
    source_ids: [confirmationSourceId(confirmation.id)],
    origin: STEP_CONFIRMATION_ORIGIN,
    document_id: null,
    updated_at: confirmation.confirmed_at,
  },
});

const latestPerStep = (confirmations: StepConfirmation[]): Map<string, StepConfirmation> => {
  const latest = new Map<string, StepConfirmation>();
  confirmations.forEach((confirmation) => {
    const current = latest.get(confirmation.step_id);
    if (!current || confirmation.confirmed_at > current.confirmed_at) {
      latest.set(confirmation.step_id, confirmation);
    }
  });
  return latest;
};

const appliesTo = (step: Step, confirmation: StepConfirmation | undefined): boolean =>
  confirmation !== undefined && !(confirmation.decision === 'confirm' && isLockedByRiskRule(step));

export const applyStepConfirmations = (
  report: Report,
  confirmations: StepConfirmation[],
): Report => {
  const route = report.procedure_route;
  if (!route || confirmations.length === 0) {
    return report;
  }
  const latest = latestPerStep(confirmations);
  const used: StepConfirmation[] = [];
  const steps = route.steps.map((step) => {
    const confirmation = step.step_id ? latest.get(step.step_id) : undefined;
    if (!confirmation || !appliesTo(step, confirmation)) {
      return step;
    }
    used.push(confirmation);
    return confirmedStep(step, confirmation);
  });
  if (used.length === 0) {
    return report;
  }
  const present = new Set(report.sources.map((source) => source.id));
  const added = used.map(confirmationSource).filter((source) => !present.has(source.id));
  return {
    ...report,
    procedure_route: { ...route, steps },
    sources: [...report.sources, ...added],
  };
};
