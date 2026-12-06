import { procedureTemplates } from '../../../pipeline/src/sources/procedure-templates.ts';
import { loadDocumentChecklists } from '../../../src/config/document-checklists';
import type { AgentRun } from '@hif/contracts';
import { JOB_STATUS } from '../../../src/constants/reports';
import { createLogger } from '../../../src/logging/logger';
import { createAgentRunRecorder } from '../../../src/services/case-file-agent/agent-run-recorder';
import type {
  CaseFileInput,
  CaseFileResult,
} from '../../../src/services/case-file-agent/run-agent';
import type { CaseFileDelivery } from '../../../src/services/case-file-agent/tools/deliver-report';
import {
  type ProcessJobDeps,
  type RouteCatalog,
} from '../../../src/services/report-worker/process-report-job';
import { procedureRouteCatalog } from '../../../src/services/report-worker/route-catalog';
import type { StoredJob } from '../../../src/repositories/report-jobs-repository';
import { fixedCaseData } from './case-data';
import { memoryArtifacts, memoryJobs } from './memory';
import { LAND_ID, SETTLEMENT_ID } from './case-data';

export const WORKER_NOW = new Date('2026-12-06T12:00:00.000Z');

export const REPORT_ID = 'report-prueba-0001';

export const RUN_ID = `run-${REPORT_ID}`;

export const pendingJob = (overrides: Partial<StoredJob> = {}): StoredJob => ({
  report_id: REPORT_ID,
  settlement_id: SETTLEMENT_ID,
  land_id: LAND_ID,
  status: JOB_STATUS.pending,
  created_at: '2026-12-06T11:00:00.000Z',
  updated_at: '2026-12-06T11:00:00.000Z',
  agent_run_id: null,
  request_hash: 'hash',
  ...overrides,
});

export const recorderFor = (input: CaseFileInput, onChange?: (run: AgentRun) => void) =>
  createAgentRunRecorder(
    {
      id: input.run_id,
      report_id: input.report_id,
      settlement_id: input.settlement_id,
      land_id: input.land_id,
      model: 'modelo-de-prueba',
      limits: { max_tool_calls: 8, max_cost_usd: 1.5 },
    },
    { now: () => WORKER_NOW, onChange },
  );

export const planStep = {
  kind: 'plan' as const,
  summary: 'Planifica la revisión del expediente.',
  tool: null,
  input: null,
  source_ids: [],
  result: 'ok' as const,
};

export const finishedAgent =
  (status: 'completed' | 'stopped_by_limit' | 'failed', delivery: CaseFileDelivery | null) =>
  async (input: CaseFileInput, onRunChange: (run: AgentRun) => void): Promise<CaseFileResult> => {
    const recorder = recorderFor(input, onRunChange);
    recorder.addStep(planStep);
    return { run: recorder.finish(status), delivery, sources: [] };
  };

export const buildWorker = (overrides: Partial<ProcessJobDeps> = {}) => {
  const jobs = memoryJobs();
  const artifacts = memoryArtifacts();
  const logLines: string[] = [];
  const logger = createLogger({}, (line) => logLines.push(line));
  const routes: RouteCatalog = procedureRouteCatalog;
  const deps: ProcessJobDeps = {
    jobs,
    artifacts,
    caseData: fixedCaseData(),
    routes,
    documentChecklists: loadDocumentChecklists(),
    caseDocumentReviews: async () => [],
    stepConfirmations: async () => [],
    stepKeysFor: (templateId) => procedureTemplates.templates[templateId],
    afterReportSaved: async () => undefined,
    runAgent: finishedAgent('completed', null),
    now: () => WORKER_NOW,
    runStaleSeconds: 900,
    logger,
    ...overrides,
  };
  return { jobs, artifacts, deps, logLines };
};

export const CONTEXT = { traceId: 'mensaje-0', deadlineMs: 60_000 };
