import type { Report } from '@hif/contracts';

type Step = NonNullable<Report['procedure_route']>['steps'][number];
type ExpectedDocument = NonNullable<Step['expected_documents']>[number];

export type PendingStep = {
  step: Step;
  documents: ExpectedDocument[];
};

export type AssistantSummary = {
  met: number;
  total: number;
  pending: PendingStep[];
  next: PendingStep | null;
};

const stepsOf = (report: Report): Step[] =>
  [...(report.procedure_route?.steps ?? [])].sort((a, b) => a.order - b.order);

export const summarize = (report: Report): AssistantSummary => {
  const steps = stepsOf(report);
  const pending = steps
    .filter((step) => step.status !== 'met')
    .map((step) => ({ step, documents: step.expected_documents ?? [] }));
  return {
    met: steps.length - pending.length,
    total: steps.length,
    pending,
    next: pending[0] ?? null,
  };
};

export const stepsForDocument = (report: Report, stepIds: string[]): Step[] =>
  stepsOf(report).filter((step) => step.step_id !== undefined && stepIds.includes(step.step_id));

const MISSING_QUESTION = /falta|pendiente|siguiente|qu[eé] hago|qu[eé] sigue|necesito/i;

export const isMissingQuestion = (question: string) => MISSING_QUESTION.test(question);
