import type { StepConfirmation } from '@hif/contracts';

type Decision = StepConfirmation['decision'];
type StepStatus = StepConfirmation['status_after'];

export const STEP_CONFIRMATION_ID_PREFIX = 'step-confirmation';

export const STEP_CONFIRMATION_ID_HASH_LENGTH = 24;

export const STEP_CONFIRMATION_SOURCE_PREFIX = 'manual:step-confirmation:';

export const STEP_CONFIRMATION_SOURCE_TYPE = 'manual';

export const STEP_CONFIRMATION_ORIGIN = 'person';

export const STATUS_AFTER_DECISION: Record<Decision, StepStatus> = {
  confirm: 'met',
  reject: 'missing',
};

export const STEP_CONFIRMATION_TEXTS = {
  decisionLabel: { confirm: 'confirmó', reject: 'rechazó' } satisfies Record<Decision, string>,
  note: (decision: Decision, role: string): string =>
    `${role} ${STEP_CONFIRMATION_TEXTS.decisionLabel[decision]} este paso.`,
  sourceTitle: (decision: Decision): string =>
    `Revisión de una persona: ${STEP_CONFIRMATION_TEXTS.decisionLabel[decision]} el paso`,
  excerpt: (decision: Decision, role: string, confirmedAt: string, hash: string): string =>
    `${role} ${STEP_CONFIRMATION_TEXTS.decisionLabel[decision]} el paso el ${confirmedAt}. Registro ${hash}.`,
} as const;
