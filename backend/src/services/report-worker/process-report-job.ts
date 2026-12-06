import type { AgentRun, Settlement, Source, StepConfirmation } from '@hif/contracts';
import type { DocumentChecklists } from '../../config/document-checklists';
import { ERRORS, type ErrorDefinition } from '../../constants/errors';
import { AGENT_RUN_ID_PREFIX, JOB_STATUS, MILLISECONDS_PER_SECOND } from '../../constants/reports';
import { AppError, toApiError } from '../../errors/app-error';
import type { Logger } from '../../logging/logger';
import type { ReportArtifactsRepository } from '../../repositories/report-artifacts-repository';
import type { ReportJobsRepository, StoredJob } from '../../repositories/report-jobs-repository';
import type { ReportMessage } from '../../schemas/report-message';
import { checkContract } from '../../schemas/contracts';
import { buildCaseInput } from '../case-file-agent/case-input';
import type { CaseFileInput, CaseFileResult } from '../case-file-agent/run-agent';
import type { ProcedureRoute } from '../case-file-agent/tools/deliver-report';
import { createAgentRunWriter } from './agent-run-writer';
import type { CaseData, CaseDataSource } from './case-data';
import type { ReviewedDocument } from '../report-updates/document-verdicts';
import { rulesEngineSource } from '../case-file-agent/rules-engine-source';
import { finalizeReport } from '../report-updates/finalize-report';
import { riskLocksFrom } from '../report-updates/route-annotations';
import { assembleReport, unresolvedSourceIds } from './report-assembler';
import { selectTemplate, type TemplateId } from './route-selection';

export interface RouteCatalog {
  build: (
    templateId: TemplateId,
    risks: Settlement['risks'],
  ) => { route: ProcedureRoute; lockedStepOrders: number[]; sources: Source[] };
}

export interface ProcessJobDeps {
  jobs: ReportJobsRepository;
  artifacts: ReportArtifactsRepository;
  caseData: CaseDataSource;
  routes: RouteCatalog;
  documentChecklists: DocumentChecklists;
  caseDocumentReviews: (settlementId: string) => Promise<ReviewedDocument[]>;
  stepConfirmations: (settlementId: string) => Promise<StepConfirmation[]>;
  stepKeysFor: (templateId: TemplateId) => string[];
  afterReportSaved: (reportId: string, settlementId: string) => Promise<void>;
  runAgent: (input: CaseFileInput, onRunChange: (run: AgentRun) => void) => Promise<CaseFileResult>;
  now: () => Date;
  runStaleSeconds: number;
  logger: Logger;
}

export interface ProcessJobContext {
  traceId: string;
  deadlineMs: number;
}

export type ProcessOutcome = 'done' | 'failed' | 'skipped' | 'busy' | 'conflict';

const runIdFor = (reportId: string): string => `${AGENT_RUN_ID_PREFIX}-${reportId}`;

const staleBefore = (deps: ProcessJobDeps): string =>
  new Date(deps.now().getTime() - deps.runStaleSeconds * MILLISECONDS_PER_SECOND).toISOString();

const withDeadline = async <Value>(work: Promise<Value>, deadlineMs: number): Promise<Value> => {
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AppError(ERRORS.reportTimeout)), deadlineMs);
  });
  try {
    return await Promise.race([work, expired]);
  } finally {
    clearTimeout(timer);
  }
};

const buildInput = (job: StoredJob, data: CaseData, deps: ProcessJobDeps): CaseFileInput => {
  const templateId = selectTemplate(data.evaluation, data.settlement, data.land);
  const planned = templateId
    ? deps.routes.build(templateId, (data.land ?? data.settlement).risks)
    : null;
  return buildCaseInput({
    settlement: data.settlement,
    land: data.land,
    evaluation: data.evaluation,
    route: planned?.route ?? null,
    lockedStepOrders: planned?.lockedStepOrders ?? [],
    routeSources: planned?.sources ?? [],
    availableNorms: data.norms,
    availableDocuments: data.documents,
    knownSources: data.sources,
    caseDocuments: data.caseDocumentTexts,
    documentChecklists: deps.documentChecklists,
    runId: runIdFor(job.report_id),
    reportId: job.report_id,
  });
};

const generate = async (job: StoredJob, context: ProcessJobContext, deps: ProcessJobDeps) => {
  const data = await deps.caseData.load(job.settlement_id, job.land_id ?? null);
  const input = buildInput(job, data, deps);
  const writer = createAgentRunWriter((run) => deps.artifacts.putAgentRun(run));
  try {
    const result = await withDeadline(deps.runAgent(input, writer.onChange), context.deadlineMs);
    await writer.flush();
    const assembled = assembleReport({
      reportId: job.report_id,
      landId: job.land_id ?? null,
      evaluation: data.evaluation,
      route: input.route,
      delivery: result.delivery,
      agentStatus: result.run.status,
      agentRunId: result.run.id,
      knownSources: [...input.known_sources, ...data.sources],
      now: deps.now(),
    });
    const knownSources = [...input.known_sources, ...data.sources];
    const report = finalizeReport({
      report: assembled,
      stepKeys: assembled.procedure_route
        ? deps.stepKeysFor(assembled.procedure_route.template_id)
        : [],
      riskLocks: riskLocksFrom(input.route, input.locked_step_orders ?? []),
      documents: await deps.caseDocumentReviews(job.settlement_id),
      confirmations: await deps.stepConfirmations(job.settlement_id),
      knownSources,
      rulesEngineSource: rulesEngineSource(data.evaluation),
      now: deps.now(),
    });
    const check = checkContract('report', report);
    if (!check.valid) {
      throw new Error(`Report ${report.id} breaks report.schema.json: ${check.errors.join('; ')}`);
    }
    if (unresolvedSourceIds(report).length > 0) {
      throw new AppError(ERRORS.reportInconsistent);
    }
    await deps.artifacts.putReport(report);
    return result.run.status;
  } finally {
    writer.close();
  }
};

const failureDefinition = (error: unknown): ErrorDefinition =>
  error instanceof AppError ? error.definition : ERRORS.reportFailed;

const recordFailure = async (
  job: StoredJob,
  error: unknown,
  context: ProcessJobContext,
  deps: ProcessJobDeps,
): Promise<boolean> => {
  deps.logger.error('report_job_failed', {
    report_id: job.report_id,
    error: error instanceof Error ? error.name : 'unknown',
  });
  return deps.jobs.markFailed(
    job.report_id,
    toApiError(failureDefinition(error), context.traceId),
    deps.now().toISOString(),
  );
};

const isFinished = (job: StoredJob): boolean =>
  job.status === JOB_STATUS.done || job.status === JOB_STATUS.failed;

const stateConflict = (reportId: string, target: string, deps: ProcessJobDeps): ProcessOutcome => {
  deps.logger.error('report_job_state_conflict', { report_id: reportId, target });
  return 'conflict';
};

const unclaimedOutcome = async (
  reportId: string,
  deps: ProcessJobDeps,
): Promise<ProcessOutcome> => {
  const current = await deps.jobs.get(reportId);
  const outcome = current?.status === JOB_STATUS.running ? 'busy' : 'skipped';
  deps.logger.info('report_job_not_claimed', { report_id: reportId, outcome });
  return outcome;
};

const applyLateVerdicts = async (job: StoredJob, deps: ProcessJobDeps): Promise<void> => {
  try {
    await deps.afterReportSaved(job.report_id, job.settlement_id);
  } catch (error) {
    deps.logger.error('report_late_verdicts_failed', {
      report_id: job.report_id,
      error: error instanceof Error ? error.name : 'unknown',
    });
  }
};

export const processReportJob = async (
  message: ReportMessage,
  context: ProcessJobContext,
  deps: ProcessJobDeps,
): Promise<ProcessOutcome> => {
  const job = await deps.jobs.get(message.report_id);
  if (!job || isFinished(job)) {
    deps.logger.info('report_job_skipped', { report_id: message.report_id });
    return 'skipped';
  }
  const claimed = await deps.jobs.claim(
    job.report_id,
    runIdFor(job.report_id),
    deps.now().toISOString(),
    staleBefore(deps),
  );
  if (!claimed) {
    return unclaimedOutcome(job.report_id, deps);
  }
  try {
    const agentStatus = await generate(job, context, deps);
    const marked = await deps.jobs.markDone(job.report_id, deps.now().toISOString());
    if (!marked) {
      return stateConflict(job.report_id, 'done', deps);
    }
    deps.logger.info('report_job_done', { report_id: job.report_id, agent_status: agentStatus });
    await applyLateVerdicts(job, deps);
    return 'done';
  } catch (error) {
    const marked = await recordFailure(job, error, context, deps);
    return marked ? 'failed' : stateConflict(job.report_id, 'failed', deps);
  }
};
