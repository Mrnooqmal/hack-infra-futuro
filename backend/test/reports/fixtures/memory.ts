import type { AgentRun, Report } from '@hif/contracts';
import type { ReportQueue } from '../../../src/integrations/queue/report-queue';
import type { ReportArtifactsRepository } from '../../../src/repositories/report-artifacts-repository';
import type {
  ReportJobsQuery,
  ReportJobsRepository,
  StoredJob,
} from '../../../src/repositories/report-jobs-repository';
import { JOB_STATUS } from '../../../src/constants/reports';

export interface MemoryJobs extends ReportJobsRepository, ReportJobsQuery {
  items: Map<string, StoredJob>;
}

export const memoryJobs = (): MemoryJobs => {
  const items = new Map<string, StoredJob>();
  const patch = (
    reportId: string,
    allowed: (job: StoredJob) => boolean,
    fields: Partial<StoredJob>,
  ) => {
    const job = items.get(reportId);
    if (!job || !allowed(job)) {
      return Promise.resolve(false);
    }
    items.set(reportId, { ...job, ...fields });
    return Promise.resolve(true);
  };
  return {
    items,
    create: async (job) => {
      if (items.has(job.report_id)) {
        return false;
      }
      items.set(job.report_id, structuredClone(job));
      return true;
    },
    get: async (reportId) => structuredClone(items.get(reportId) ?? null),
    latestForSettlement: async (settlementId) =>
      [...items.values()]
        .filter((job) => job.settlement_id === settlementId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null,
    claim: (reportId, runId, now, staleBefore) =>
      patch(
        reportId,
        (job) =>
          job.status === JOB_STATUS.pending ||
          (job.status === JOB_STATUS.running && job.updated_at < staleBefore),
        { status: JOB_STATUS.running, agent_run_id: runId, updated_at: now },
      ),
    refreshPending: (reportId, now, staleBefore) =>
      patch(reportId, (job) => job.status === JOB_STATUS.pending && job.updated_at < staleBefore, {
        updated_at: now,
      }),
    markDone: (reportId, now) =>
      patch(reportId, (job) => job.status === JOB_STATUS.running, {
        status: JOB_STATUS.done,
        updated_at: now,
      }),
    markFailed: (reportId, error, now) =>
      patch(
        reportId,
        (job) => job.status === JOB_STATUS.pending || job.status === JOB_STATUS.running,
        { status: JOB_STATUS.failed, error, updated_at: now },
      ),
  };
};

export interface MemoryArtifacts extends ReportArtifactsRepository {
  reports: Map<string, Report>;
  runs: Map<string, AgentRun>;
  runWrites: AgentRun[];
}

export const memoryArtifacts = (): MemoryArtifacts => {
  const reports = new Map<string, Report>();
  const runs = new Map<string, AgentRun>();
  const runWrites: AgentRun[] = [];
  return {
    reports,
    runs,
    runWrites,
    getReport: async (reportId) => reports.get(reportId) ?? null,
    putReport: async (report) => {
      reports.set(report.id, structuredClone(report));
    },
    getAgentRun: async (runId) => runs.get(runId) ?? null,
    putAgentRun: async (run) => {
      runs.set(run.id, structuredClone(run));
      runWrites.push(structuredClone(run));
    },
  };
};

export interface MemoryQueue extends ReportQueue {
  messages: Array<{ report_id: string }>;
}

export const memoryQueue = (failure?: Error): MemoryQueue => {
  const messages: MemoryQueue['messages'] = [];
  return {
    messages,
    enqueue: async (message) => {
      if (failure) {
        throw failure;
      }
      messages.push(message);
    },
  };
};
