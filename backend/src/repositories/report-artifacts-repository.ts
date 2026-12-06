import type { AgentRun, Report } from '@hif/contracts';
import { OBJECT_EXTENSION } from '../constants/reports';
import type { ObjectStore } from './object-store';

export interface ReportArtifactsRepository {
  getReport: (reportId: string) => Promise<Report | null>;
  putReport: (report: Report) => Promise<void>;
  getAgentRun: (runId: string) => Promise<AgentRun | null>;
  putAgentRun: (run: AgentRun) => Promise<void>;
}

export interface ReportArtifactsOptions {
  store: ObjectStore;
  reportsPrefix: string;
  agentRunsPrefix: string;
}

export const createReportArtifactsRepository = ({
  store,
  reportsPrefix,
  agentRunsPrefix,
}: ReportArtifactsOptions): ReportArtifactsRepository => {
  const reportKey = (reportId: string): string => `${reportsPrefix}${reportId}${OBJECT_EXTENSION}`;
  const runKey = (runId: string): string => `${agentRunsPrefix}${runId}${OBJECT_EXTENSION}`;
  return {
    getReport: async (reportId) => (await store.getJson(reportKey(reportId))) as Report | null,
    putReport: (report) => store.putJson(reportKey(report.id), report),
    getAgentRun: async (runId) => (await store.getJson(runKey(runId))) as AgentRun | null,
    putAgentRun: (run) => store.putJson(runKey(run.id), run),
  };
};
