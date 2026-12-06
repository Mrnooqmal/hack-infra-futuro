import { createHash } from 'node:crypto';
import type { Report, StepConfirmation, StepConfirmationRequest } from '@hif/contracts';
import { ERRORS } from '../../constants/errors';
import { JOB_STATUS, OBJECT_EXTENSION, STEP_UPDATE_MAX_ATTEMPTS } from '../../constants/reports';
import {
  STATUS_AFTER_DECISION,
  STEP_CONFIRMATION_ID_HASH_LENGTH,
  STEP_CONFIRMATION_ID_PREFIX,
} from '../../constants/step-confirmations';
import { AppError } from '../../errors/app-error';
import type { Logger } from '../../logging/logger';
import type { ReportJobsQuery } from '../../repositories/report-jobs-repository';
import type { StepConfirmationsRepository } from '../../repositories/step-confirmations-repository';
import {
  StaleWriteError,
  type VersionedObjectStore,
} from '../../repositories/versioned-object-store';
import { canonicalJson, type Json } from '../decisions/canonical-json';
import { withBriefing } from '../report-updates/finalize-report';
import { isLockedByRiskRule } from '../report-updates/route-annotations';
import { applyStepConfirmations } from '../report-updates/step-confirmations';
import { assertPublishable } from '../report-updates/update-report-from-documents';

type Step = NonNullable<Report['procedure_route']>['steps'][number];
type Unsealed = Omit<StepConfirmation, 'id' | 'content_hash'>;

export interface ConfirmStepDeps {
  jobs: Pick<ReportJobsQuery, 'latestForSettlement'>;
  confirmations: StepConfirmationsRepository;
  store: VersionedObjectStore;
  reportsPrefix: string;
  now: () => Date;
  logger: Logger;
}

export interface ConfirmStepInput {
  settlementId: string;
  stepId: string;
  request: StepConfirmationRequest;
  idempotencyKey: string;
}

const FIRST_REVISION = 1;

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export const confirmationHashOf = (unsealed: Unsealed): string =>
  sha256(canonicalJson(unsealed as unknown as Json));

const confirmationIdFor = (idempotencyKey: string): string =>
  `${STEP_CONFIRMATION_ID_PREFIX}-${sha256(idempotencyKey).slice(0, STEP_CONFIRMATION_ID_HASH_LENGTH)}`;

const sameRequest = (stored: StepConfirmation, input: ConfirmStepInput): boolean =>
  stored.settlement_id === input.settlementId &&
  stored.step_id === input.stepId &&
  stored.decision === input.request.decision &&
  stored.confirmed_by_role === input.request.confirmed_by_role &&
  stored.note === (input.request.note ?? null);

const replay = (stored: StepConfirmation, input: ConfirmStepInput, deps: ConfirmStepDeps) => {
  if (!sameRequest(stored, input)) {
    throw new AppError(ERRORS.idempotencyConflict);
  }
  deps.logger.info('step_confirmation_replayed', { confirmation_id: stored.id });
  return stored;
};

interface Target {
  reportId: string;
  key: string;
  report: Report;
  etag: string;
  step: Step;
}

const locateTarget = async (input: ConfirmStepInput, deps: ConfirmStepDeps): Promise<Target> => {
  const job = await deps.jobs.latestForSettlement(input.settlementId);
  if (!job || job.status !== JOB_STATUS.done) {
    throw new AppError(ERRORS.reportNotFound);
  }
  const key = `${deps.reportsPrefix}${job.report_id}${OBJECT_EXTENSION}`;
  const current = await deps.store.getJsonVersioned(key);
  if (!current) {
    throw new AppError(ERRORS.reportNotFound);
  }
  const report = current.value as Report;
  const step = report.procedure_route?.steps.find(
    (candidate) => candidate.step_id === input.stepId,
  );
  if (!step) {
    throw new AppError(ERRORS.stepNotFound);
  }
  return { reportId: job.report_id, key, report, etag: current.etag, step };
};

const assertAllowed = (target: Target, input: ConfirmStepInput): void => {
  const seen = input.request.report_revision;
  if (seen !== null && seen !== undefined && seen !== (target.report.revision ?? FIRST_REVISION)) {
    throw new AppError(ERRORS.reportChanged);
  }
  if (input.request.decision === 'confirm' && isLockedByRiskRule(target.step)) {
    throw new AppError(ERRORS.riskLocked);
  }
};

const sealed = (
  input: ConfirmStepInput,
  target: Target,
  deps: ConfirmStepDeps,
): StepConfirmation => {
  const unsealed: Unsealed = {
    settlement_id: input.settlementId,
    report_id: target.reportId,
    step_id: input.stepId,
    step_order: target.step.order,
    decision: input.request.decision,
    confirmed_by_role: input.request.confirmed_by_role,
    note: input.request.note ?? null,
    status_before: target.step.status,
    status_after: STATUS_AFTER_DECISION[input.request.decision],
    report_revision: (target.report.revision ?? FIRST_REVISION) + 1,
    confirmed_at: deps.now().toISOString(),
  };
  return {
    ...unsealed,
    id: confirmationIdFor(input.idempotencyKey),
    content_hash: confirmationHashOf(unsealed),
  };
};

const updatedReport = (target: Target, confirmation: StepConfirmation): Report =>
  withBriefing({
    ...applyStepConfirmations(target.report, [confirmation]),
    revision: confirmation.report_revision,
    updated_at: confirmation.confirmed_at,
  });

const applyOnce = async (
  input: ConfirmStepInput,
  deps: ConfirmStepDeps,
): Promise<StepConfirmation> => {
  const target = await locateTarget(input, deps);
  assertAllowed(target, input);
  const confirmation = sealed(input, target, deps);
  const report = updatedReport(target, confirmation);
  assertPublishable(report);
  await deps.store.putJsonIfMatch(target.key, report, target.etag);
  return confirmation;
};

const applyWithRetry = async (
  input: ConfirmStepInput,
  deps: ConfirmStepDeps,
): Promise<StepConfirmation> => {
  const seen = input.request.report_revision;
  const attempts = seen === null || seen === undefined ? STEP_UPDATE_MAX_ATTEMPTS : 1;
  for (let tries = 1; tries <= attempts; tries += 1) {
    try {
      return await applyOnce(input, deps);
    } catch (error) {
      if (!(error instanceof StaleWriteError)) {
        throw error;
      }
    }
  }
  throw new AppError(ERRORS.reportChanged);
};

export const confirmStep = async (
  input: ConfirmStepInput,
  deps: ConfirmStepDeps,
): Promise<StepConfirmation> => {
  const existing = await deps.confirmations.get(
    input.settlementId,
    confirmationIdFor(input.idempotencyKey),
  );
  if (existing) {
    return replay(existing, input, deps);
  }
  const confirmation = await applyWithRetry(input, deps);
  const stored = await deps.confirmations.putIfAbsent(confirmation);
  if (!stored) {
    const winner = await deps.confirmations.get(input.settlementId, confirmation.id);
    return winner ? replay(winner, input, deps) : confirmation;
  }
  deps.logger.info('step_confirmed', {
    confirmation_id: confirmation.id,
    report_id: confirmation.report_id,
    step_id: confirmation.step_id,
    decision: confirmation.decision,
    from: confirmation.status_before,
    to: confirmation.status_after,
    revision: confirmation.report_revision,
  });
  return confirmation;
};
