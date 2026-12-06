import { describe, expect, it, vi } from 'vitest';
import { createReportWorkerHandler } from '../../src/handlers/report-worker-handler';
import { sqsEvent } from './fixtures/events';
import { buildWorker, finishedAgent, pendingJob, REPORT_ID } from './fixtures/worker';

const DEADLINE = () => 60_000;

describe('report worker handler', () => {
  it('processes a message and reports no failures', async () => {
    const worker = buildWorker();
    await worker.jobs.create(pendingJob());
    const handler = createReportWorkerHandler(worker.deps, worker.deps.logger, {
      busyMaxReceives: 3,
    });
    const result = await handler(sqsEvent(JSON.stringify({ report_id: REPORT_ID })), DEADLINE);
    expect(result).toEqual({ batchItemFailures: [] });
    expect(worker.jobs.items.get(REPORT_ID)?.status).toBe('done');
  });

  it('drops a malformed message without retrying and keeps processing the rest', async () => {
    const worker = buildWorker({ runAgent: vi.fn(finishedAgent('completed', null)) });
    await worker.jobs.create(pendingJob());
    const handler = createReportWorkerHandler(worker.deps, worker.deps.logger, {
      busyMaxReceives: 3,
    });
    const result = await handler(
      sqsEvent('no es json', JSON.stringify({ otro: 1 }), JSON.stringify({ report_id: REPORT_ID })),
      DEADLINE,
    );
    expect(result).toEqual({ batchItemFailures: [] });
    expect(worker.jobs.items.get(REPORT_ID)?.status).toBe('done');
  });

  it('returns the message for retry when the state store fails before the claim', async () => {
    const worker = buildWorker();
    worker.jobs.get = async () => {
      throw new Error('dynamodb no disponible');
    };
    const handler = createReportWorkerHandler(worker.deps, worker.deps.logger, {
      busyMaxReceives: 3,
    });
    const result = await handler(sqsEvent(JSON.stringify({ report_id: REPORT_ID })), DEADLINE);
    expect(result).toEqual({ batchItemFailures: [{ itemIdentifier: 'mensaje-0' }] });
  });

  it('does not retry a message whose job failed with an unexpected error', async () => {
    const worker = buildWorker({
      runAgent: async () => {
        throw new Error('fallo del agente');
      },
    });
    await worker.jobs.create(pendingJob());
    const handler = createReportWorkerHandler(worker.deps, worker.deps.logger, {
      busyMaxReceives: 3,
    });
    const result = await handler(sqsEvent(JSON.stringify({ report_id: REPORT_ID })), DEADLINE);
    expect(result).toEqual({ batchItemFailures: [] });
    expect(worker.jobs.items.get(REPORT_ID)?.status).toBe('failed');
  });
});
