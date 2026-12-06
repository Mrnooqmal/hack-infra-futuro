import { describe, expect, it, vi } from 'vitest';
import { processReportJob } from '../../src/services/report-worker/process-report-job';
import { buildWorker, CONTEXT, pendingJob, REPORT_ID } from './fixtures/worker';

const MESSAGE = { report_id: REPORT_ID };

describe('worker briefing and late verdicts', () => {
  it('stores the report with step ids, a briefing and revision 1', async () => {
    const worker = buildWorker();
    await worker.jobs.create(pendingJob());
    await processReportJob(MESSAGE, CONTEXT, worker.deps);
    const report = worker.artifacts.reports.get(REPORT_ID);
    expect(report?.revision).toBe(1);
    expect(report?.briefing?.progress.total).toBe(report?.procedure_route?.steps.length);
    report?.procedure_route?.steps.forEach((step) => expect(step.step_id).toBeTruthy());
  });

  it('applies verdicts that arrived while the agent was running, after marking the job done', async () => {
    const afterReportSaved = vi.fn(async () => undefined);
    const worker = buildWorker({ afterReportSaved });
    await worker.jobs.create(pendingJob());
    await processReportJob(MESSAGE, CONTEXT, worker.deps);
    expect(afterReportSaved).toHaveBeenCalledWith(REPORT_ID, expect.any(String));
  });

  it('keeps the job done when applying late verdicts fails', async () => {
    const worker = buildWorker({ afterReportSaved: async () => Promise.reject(new Error('s3')) });
    await worker.jobs.create(pendingJob());
    expect(await processReportJob(MESSAGE, CONTEXT, worker.deps)).toBe('done');
    expect(worker.logLines.some((line) => line.includes('report_late_verdicts_failed'))).toBe(true);
  });
});
