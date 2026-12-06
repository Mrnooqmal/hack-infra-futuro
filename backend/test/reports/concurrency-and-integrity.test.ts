import { describe, expect, it, vi } from 'vitest';
import { createReportWorkerHandler } from '../../src/handlers/report-worker-handler';
import { checkContract } from '../../src/schemas/contracts';
import {
  assembleReport,
  unresolvedSourceIds,
} from '../../src/services/report-worker/report-assembler';
import { processReportJob } from '../../src/services/report-worker/process-report-job';
import { procedureRouteCatalog } from '../../src/services/report-worker/route-catalog';
import { fictionalCase } from './fixtures/case-data';
import { sqsEventWithReceives } from './fixtures/events';
import { memoryJobs } from './fixtures/memory';
import {
  buildWorker,
  CONTEXT,
  finishedAgent,
  pendingJob,
  REPORT_ID,
  RUN_ID,
  WORKER_NOW,
} from './fixtures/worker';

const MESSAGE = { report_id: REPORT_ID };

describe('concurrent claims', () => {
  it('lets only one of two simultaneous claims win', async () => {
    const jobs = memoryJobs();
    await jobs.create(pendingJob());
    const claims = await Promise.all([
      jobs.claim(REPORT_ID, RUN_ID, '2026-12-06T12:00:00.000Z', '2026-12-06T11:45:00.000Z'),
      jobs.claim(REPORT_ID, RUN_ID, '2026-12-06T12:00:00.000Z', '2026-12-06T11:45:00.000Z'),
    ]);
    expect(claims.filter(Boolean)).toHaveLength(1);
  });

  it('runs the agent once when two workers receive the same message', async () => {
    const runAgent = vi.fn(finishedAgent('completed', null));
    const { deps, jobs } = buildWorker({ runAgent });
    await jobs.create(pendingJob());
    const outcomes = await Promise.all([
      processReportJob(MESSAGE, CONTEXT, deps),
      processReportJob(MESSAGE, CONTEXT, deps),
    ]);
    expect(runAgent).toHaveBeenCalledTimes(1);
    expect(outcomes.filter((outcome) => outcome === 'done')).toHaveLength(1);
    expect(outcomes.filter((outcome) => outcome === 'busy' || outcome === 'skipped')).toHaveLength(
      1,
    );
  });
});

describe('state conflicts', () => {
  it('logs a conflict and not a success when markDone returns false', async () => {
    const { deps, jobs, logLines } = buildWorker();
    await jobs.create(pendingJob());
    jobs.markDone = async () => false;
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('conflict');
    const events = logLines.map((line) => JSON.parse(line).event);
    expect(events).toContain('report_job_state_conflict');
    expect(events).not.toContain('report_job_done');
  });

  it('logs a conflict when markFailed returns false', async () => {
    const { deps, jobs, logLines } = buildWorker({
      runAgent: async () => {
        throw new Error('fallo');
      },
    });
    await jobs.create(pendingJob());
    jobs.markFailed = async () => false;
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('conflict');
    expect(logLines.map((line) => JSON.parse(line).event)).toContain('report_job_state_conflict');
  });

  it('reports a recent running job as busy', async () => {
    const { deps, jobs } = buildWorker();
    await jobs.create(pendingJob({ status: 'running', updated_at: '2026-12-06T11:59:00.000Z' }));
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('busy');
  });
});

describe('busy messages', () => {
  const body = JSON.stringify(MESSAGE);
  const runningRecently = async () => {
    const worker = buildWorker();
    await worker.jobs.create(
      pendingJob({ status: 'running', updated_at: '2026-12-06T11:59:00.000Z' }),
    );
    return createReportWorkerHandler(worker.deps, worker.deps.logger, { busyMaxReceives: 3 });
  };

  it('returns the message to the queue while it has retries left', async () => {
    const handler = await runningRecently();
    expect(await handler(sqsEventWithReceives(body, 1), () => 1000)).toEqual({
      batchItemFailures: [{ itemIdentifier: 'mensaje-0' }],
    });
  });

  it('drops the message at the retry limit so it does not loop to the dead letter queue', async () => {
    const handler = await runningRecently();
    expect(await handler(sqsEventWithReceives(body, 3), () => 1000)).toEqual({
      batchItemFailures: [],
    });
  });
});

describe('referential integrity of the report', () => {
  const GHOST = 'ley_chile:0:art404';
  const data = fictionalCase();
  const { route } = procedureRouteCatalog.build('fiscal_residential', []);

  const delivery = (ghostOnly: boolean) => ({
    summary: {
      text: 'Resumen',
      source_ids: ghostOnly ? [GHOST] : [GHOST, 'prc:05109:ZONA-EJEMPLO'],
    },
    legal_layer: [
      { kind: 'norm' as const, statement: 'Afirmación sin fuente real', source_ids: [GHOST] },
      {
        kind: 'norm' as const,
        statement: 'Afirmación con fuente',
        source_ids: [GHOST, 'prc:05109:ZONA-EJEMPLO'],
      },
    ],
    procedure_route: {
      ...route,
      steps: route.steps.map((step, index) => ({
        ...step,
        status: index === 0 ? ('met' as const) : step.status,
        evidence_source_ids: index === 0 ? [GHOST] : [],
        legal_basis_source_ids: [...step.legal_basis_source_ids, GHOST],
      })),
    },
    missing_data: [],
    drafts: [
      {
        id: 'borrador-1',
        kind: 'dom_inquiry' as const,
        title: 'Borrador',
        body: 'Texto',
        source_ids: [GHOST],
        status: 'draft' as const,
      },
    ],
    sources: [],
  });

  const assemble = (ghostOnly: boolean) =>
    assembleReport({
      reportId: 'report-x',
      landId: data.land?.id ?? null,
      evaluation: data.evaluation,
      route,
      delivery: delivery(ghostOnly),
      agentStatus: 'completed',
      agentRunId: 'run-report-x',
      knownSources: [
        ...procedureRouteCatalog.build('fiscal_residential', []).sources,
        ...data.sources,
      ],
      now: WORKER_NOW,
    });

  it('removes unresolvable ids everywhere and leaves a consistent, valid report', () => {
    const report = assemble(false);
    expect(unresolvedSourceIds(report)).toEqual([]);
    expect(JSON.stringify(report)).not.toContain(GHOST);
    expect(checkContract('report', report)).toEqual({ valid: true, errors: [] });
    expect(report.summary.source_ids).toEqual(['prc:05109:ZONA-EJEMPLO']);
    expect(report.legal_layer).toHaveLength(1);
    expect(report.drafts).toEqual([]);
  });

  it('downgrades a step whose only evidence disappears and replaces an empty summary source', () => {
    const report = assemble(true);
    expect(report.procedure_route?.steps[0]?.status).toBe('unknown');
    expect(report.summary.source_ids).toEqual(['manual:dato-faltante']);
    expect(unresolvedSourceIds(report)).toEqual([]);
  });

  it('records each omission in missing_data', () => {
    const notes = assemble(false).missing_data.join(' ');
    expect(notes).toContain('la capa legal');
    expect(notes).toContain('la ruta de trámites');
    expect(notes).toContain('los borradores');
    expect(notes).toContain('El paso 1');
  });

  it('fails the job with a contract error when the integrity check does not pass', async () => {
    const withoutManual = fictionalCase({
      sources: fictionalCase().sources.filter((source) => source.id !== 'manual:dato-faltante'),
    });
    const { deps, jobs, artifacts } = buildWorker({
      caseData: { load: async () => withoutManual },
      runAgent: finishedAgent('failed', null),
    });
    await jobs.create(pendingJob());
    expect(await processReportJob(MESSAGE, CONTEXT, deps)).toBe('failed');
    expect(jobs.items.get(REPORT_ID)?.error?.code).toBe('report_integrity_failed');
    expect(artifacts.reports.size).toBe(0);
  });
});
