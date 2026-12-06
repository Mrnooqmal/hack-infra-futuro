import type { AgentRun } from '@hif/contracts';
import { describe, expect, it, vi } from 'vitest';
import { ERRORS } from '../../src/constants/errors';
import { AppError } from '../../src/errors/app-error';
import { checkContract } from '../../src/schemas/contracts';
import { processReportJob } from '../../src/services/report-worker/process-report-job';
import { fictionalCase, fixedCaseData } from './fixtures/case-data';
import {
  buildWorker,
  CONTEXT,
  finishedAgent,
  pendingJob,
  planStep,
  recorderFor,
  REPORT_ID,
  RUN_ID,
} from './fixtures/worker';

const MESSAGE = { report_id: REPORT_ID };

const setup = async (overrides = {}, job = pendingJob()) => {
  const worker = buildWorker(overrides);
  await worker.jobs.create(job);
  return worker;
};

describe('processReportJob', () => {
  it('runs a pending job to done and stores a valid report with the agent run id', async () => {
    const { deps, jobs, artifacts } = await setup();
    const outcome = await processReportJob(MESSAGE, CONTEXT, deps);
    expect(outcome).toBe('done');
    const job = jobs.items.get(REPORT_ID);
    expect(job).toMatchObject({ status: 'done', agent_run_id: RUN_ID });
    const report = artifacts.reports.get(REPORT_ID);
    expect(checkContract('report', report)).toEqual({ valid: true, errors: [] });
    expect(report).toMatchObject({ id: REPORT_ID, agent_run_id: RUN_ID, generated_by: 'live' });
  });

  it('moves the job to running before the agent starts', async () => {
    let statusDuringRun = '';
    const worker = await setup();
    worker.deps.runAgent = async (input, onChange) => {
      statusDuringRun = worker.jobs.items.get(REPORT_ID)?.status ?? '';
      return finishedAgent('completed', null)(input, onChange);
    };
    await processReportJob(MESSAGE, CONTEXT, worker.deps);
    expect(statusDuringRun).toBe('running');
  });

  it.each(['done', 'failed'] as const)(
    'ignores a repeated message for a %s job',
    async (status) => {
      const runAgent = vi.fn(finishedAgent('completed', null));
      const { deps, jobs, artifacts } = await setup({ runAgent }, pendingJob({ status }));
      expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('skipped');
      expect(runAgent).not.toHaveBeenCalled();
      expect(jobs.items.get(REPORT_ID)?.status).toBe(status);
      expect(artifacts.reports.size).toBe(0);
    },
  );

  it('ignores a message for a job that does not exist', async () => {
    const { deps } = buildWorker();
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('skipped');
  });

  it('ignores a duplicate delivery while another worker is running the job', async () => {
    const runAgent = vi.fn(finishedAgent('completed', null));
    const recent = pendingJob({ status: 'running', updated_at: '2026-12-06T11:59:00.000Z' });
    const { deps } = await setup({ runAgent }, recent);
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('busy');
    expect(runAgent).not.toHaveBeenCalled();
  });

  it('takes over a running job whose worker stopped long ago', async () => {
    const stale = pendingJob({ status: 'running', updated_at: '2026-12-06T10:00:00.000Z' });
    const { deps, jobs } = await setup({}, stale);
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('done');
    expect(jobs.items.get(REPORT_ID)?.status).toBe('done');
  });

  it('reports the missing data and finishes done when the agent stops by limit', async () => {
    const { deps, artifacts } = await setup({ runAgent: finishedAgent('stopped_by_limit', null) });
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('done');
    const report = artifacts.reports.get(REPORT_ID);
    expect(checkContract('report', report).valid).toBe(true);
    expect(report?.legal_layer).toEqual([]);
    expect(report?.drafts).toEqual([]);
    expect(report?.summary.source_ids).toEqual(['manual:dato-faltante']);
    expect(report?.missing_data.join(' ')).toContain('límite de llamadas o de gasto');
    expect(report?.recommendation).toBe('relocate');
    expect(report?.coverage?.status).toBe('partial');
    expect(report?.procedure_route?.steps.every((step) => step.status === 'unknown')).toBe(true);
  });

  it('reports the missing data when the agent ends failed', async () => {
    const { deps, artifacts } = await setup({ runAgent: finishedAgent('failed', null) });
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('done');
    const report = artifacts.reports.get(REPORT_ID);
    expect(checkContract('report', report).valid).toBe(true);
    expect(report?.missing_data.join(' ')).toContain('falló');
  });

  it('keeps a null route when the evaluation has insufficient information', async () => {
    const data = fictionalCase();
    const evaluation = { ...data.evaluation, recommendation: 'insufficient_information' as const };
    const { deps, artifacts } = await setup({
      caseData: fixedCaseData({ ...data, evaluation }),
      runAgent: finishedAgent('failed', null),
    });
    await processReportJob(MESSAGE, CONTEXT, deps);
    const report = artifacts.reports.get(REPORT_ID);
    expect(report?.procedure_route).toBeNull();
    expect(checkContract('report', report).valid).toBe(true);
  });

  it('marks the job failed with a contract error and no internals on an unexpected error', async () => {
    const runAgent = async () => {
      throw new Error('detalle interno con secreto-123');
    };
    const { deps, jobs, artifacts, logLines } = await setup({ runAgent });
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('failed');
    const job = jobs.items.get(REPORT_ID);
    expect(job?.status).toBe('failed');
    expect(job?.error).toEqual({
      code: 'report_generation_failed',
      message: expect.any(String),
      trace_id: CONTEXT.traceId,
    });
    expect(checkContract('api-error', job?.error).valid).toBe(true);
    expect(artifacts.reports.size).toBe(0);
    expect(logLines.join('')).not.toContain('secreto-123');
  });

  it('marks the job failed with a case error when the settlement is not published', async () => {
    const caseData = {
      load: async () => {
        throw new AppError(ERRORS.caseNotFound);
      },
    };
    const { deps, jobs } = await setup({ caseData });
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('failed');
    expect(jobs.items.get(REPORT_ID)?.error?.code).toBe('case_not_found');
  });

  it('marks the job failed when the agent does not finish before the deadline', async () => {
    const runAgent = () => new Promise<never>(() => undefined);
    const { deps, jobs } = await setup({ runAgent });
    const outcome = await processReportJob(MESSAGE, { ...CONTEXT, deadlineMs: 20 }, deps);
    expect(outcome).toBe('failed');
    expect(jobs.items.get(REPORT_ID)?.error?.code).toBe('report_timeout');
  });

  it('fails the job when the assembled report breaks the contract', async () => {
    const delivery = {
      summary: { text: 'Resumen', source_ids: ['manual:dato-faltante'] },
      legal_layer: [],
      procedure_route: null,
      missing_data: [],
      drafts: [],
      sources: [],
    };
    const { deps, jobs, artifacts } = await setup({
      runAgent: finishedAgent('completed', { ...delivery, missing_data: [5 as never] }),
    });
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('failed');
    expect(jobs.items.get(REPORT_ID)?.status).toBe('failed');
    expect(artifacts.reports.size).toBe(0);
  });

  it('fails the job when an agent run does not satisfy the contract', async () => {
    const runAgent = async (
      input: Parameters<ReturnType<typeof finishedAgent>>[0],
      onChange: (run: AgentRun) => void,
    ) => {
      const recorder = recorderFor(input, (run) => onChange({ ...run, status: 'otro' as never }));
      recorder.addStep(planStep);
      return { run: recorder.finish('completed'), delivery: null, sources: [] };
    };
    const { deps, jobs } = await setup({ runAgent });
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('failed');
    expect(jobs.items.get(REPORT_ID)?.status).toBe('failed');
  });

  it('lets the message retry when the state store fails before the job is claimed', async () => {
    const { deps, jobs } = await setup();
    jobs.get = async () => {
      throw new Error('dynamodb no disponible');
    };
    await expect(processReportJob(MESSAGE, CONTEXT, deps)).rejects.toThrow();
    expect(jobs.items.get(REPORT_ID)?.status).toBe('pending');
  });
});
