import type { AgentRun, ReportJob } from '@hif/contracts';
import { ERRORS } from '../../constants/errors';
import { JOB_STATUS, MILLISECONDS_PER_SECOND, RESOURCE_ID_PATTERN } from '../../constants/reports';
import { AppError, toApiError } from '../../errors/app-error';
import type { ReportArtifactsRepository } from '../../repositories/report-artifacts-repository';
import type { ReportJobsQuery, StoredJob } from '../../repositories/report-jobs-repository';
import { toReportJob } from './report-job-view';

export interface GetReportDeps {
  query: ReportJobsQuery;
  artifacts: ReportArtifactsRepository;
  now: () => Date;
  runStaleSeconds: number;
  staleMarginSeconds: number;
}

const assertResourceId = (id: string): void => {
  if (!RESOURCE_ID_PATTERN.test(id)) {
    throw new AppError(ERRORS.invalidResourceId);
  }
};

const isAbandoned = (job: StoredJob, deps: GetReportDeps): boolean => {
  const limitMs = (deps.runStaleSeconds + deps.staleMarginSeconds) * MILLISECONDS_PER_SECOND;
  return (
    job.status === JOB_STATUS.running &&
    deps.now().getTime() - new Date(job.updated_at).getTime() > limitMs
  );
};

const presentedAsTimedOut = (job: StoredJob, traceId: string): ReportJob => ({
  ...toReportJob(job),
  status: JOB_STATUS.failed,
  error: toApiError(ERRORS.reportTimeout, traceId),
});

export const getLatestReportJob = async (
  settlementId: string,
  traceId: string,
  deps: GetReportDeps,
): Promise<ReportJob> => {
  assertResourceId(settlementId);
  const job = await deps.query.latestForSettlement(settlementId);
  if (!job) {
    throw new AppError(ERRORS.reportNotFound);
  }
  if (isAbandoned(job, deps)) {
    return presentedAsTimedOut(job, traceId);
  }
  if (job.status !== JOB_STATUS.done) {
    return toReportJob(job);
  }
  const report = await deps.artifacts.getReport(job.report_id);
  if (!report) {
    throw new Error(`Report ${job.report_id} is done but its file is missing`);
  }
  return toReportJob(job, report);
};

export const getAgentRun = async (
  runId: string,
  deps: Pick<GetReportDeps, 'artifacts'>,
): Promise<AgentRun> => {
  assertResourceId(runId);
  const run = await deps.artifacts.getAgentRun(runId);
  if (!run) {
    throw new AppError(ERRORS.agentRunNotFound);
  }
  return run;
};
