import { createHash } from 'node:crypto';
import type { ReportJob, ReportRequest } from '@hif/contracts';
import { ERRORS } from '../../constants/errors';
import {
  JOB_STATUS,
  MILLISECONDS_PER_SECOND,
  REPORT_ID_HASH_LENGTH,
  REPORT_ID_PREFIX,
} from '../../constants/reports';
import { AppError, toApiError } from '../../errors/app-error';
import type { ReportQueue } from '../../integrations/queue/report-queue';
import type { Logger } from '../../logging/logger';
import type { ReportJobsRepository, StoredJob } from '../../repositories/report-jobs-repository';
import { toReportJob } from './report-job-view';

export interface CreateReportJobDeps {
  jobs: ReportJobsRepository;
  queue: ReportQueue;
  now: () => Date;
  logger: Logger;
  pendingRequeueSeconds: number;
}

export interface CreateReportJobInput {
  request: ReportRequest;
  idempotencyKey: string;
  traceId: string;
}

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const requestHash = (request: ReportRequest): string =>
  sha256(
    JSON.stringify({ settlement_id: request.settlement_id, land_id: request.land_id ?? null }),
  );

const reportIdFor = (idempotencyKey: string): string =>
  `${REPORT_ID_PREFIX}-${sha256(idempotencyKey).slice(0, REPORT_ID_HASH_LENGTH)}`;

const newJob = (input: CreateReportJobInput, now: Date): StoredJob => ({
  report_id: reportIdFor(input.idempotencyKey),
  settlement_id: input.request.settlement_id,
  land_id: input.request.land_id ?? null,
  status: JOB_STATUS.pending,
  created_at: now.toISOString(),
  updated_at: now.toISOString(),
  agent_run_id: null,
  request_hash: requestHash(input.request),
});

const requeueIfOrphaned = async (stored: StoredJob, deps: CreateReportJobDeps): Promise<void> => {
  if (stored.status !== JOB_STATUS.pending) {
    return;
  }
  const now = deps.now();
  const staleBefore = new Date(
    now.getTime() - deps.pendingRequeueSeconds * MILLISECONDS_PER_SECOND,
  );
  const won = await deps.jobs.refreshPending(
    stored.report_id,
    now.toISOString(),
    staleBefore.toISOString(),
  );
  if (!won) {
    return;
  }
  try {
    await deps.queue.enqueue({ report_id: stored.report_id });
    deps.logger.info('report_job_requeued', { report_id: stored.report_id });
  } catch (error) {
    deps.logger.error('report_requeue_failed', {
      report_id: stored.report_id,
      error: error instanceof Error ? error.name : 'unknown',
    });
  }
};

const existingJob = async (job: StoredJob, deps: CreateReportJobDeps): Promise<ReportJob> => {
  const stored = await deps.jobs.get(job.report_id);
  if (!stored) {
    throw new Error(`Job ${job.report_id} exists but cannot be read`);
  }
  if (stored.request_hash !== job.request_hash) {
    throw new AppError(ERRORS.idempotencyConflict);
  }
  deps.logger.info('report_job_replayed', { report_id: job.report_id, status: stored.status });
  await requeueIfOrphaned(stored, deps);
  return toReportJob(stored);
};

const enqueueOrFail = async (
  job: StoredJob,
  traceId: string,
  deps: CreateReportJobDeps,
): Promise<ReportJob> => {
  try {
    await deps.queue.enqueue({ report_id: job.report_id });
  } catch (error) {
    deps.logger.error('report_enqueue_failed', {
      report_id: job.report_id,
      error: error instanceof Error ? error.name : 'unknown',
    });
    await deps.jobs.markFailed(
      job.report_id,
      toApiError(ERRORS.enqueueFailed, traceId),
      deps.now().toISOString(),
    );
    throw new AppError(ERRORS.enqueueFailed);
  }
  deps.logger.info('report_job_enqueued', { report_id: job.report_id });
  return toReportJob(job);
};

export const createReportJob = async (
  input: CreateReportJobInput,
  deps: CreateReportJobDeps,
): Promise<ReportJob> => {
  const job = newJob(input, deps.now());
  const created = await deps.jobs.create(job);
  return created ? enqueueOrFail(job, input.traceId, deps) : existingJob(job, deps);
};
