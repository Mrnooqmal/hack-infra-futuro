import type { AgentRun, Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import agentRunExample from '../../../docs/CONTRACTS/examples/agent-run.example.json' with { type: 'json' };
import reportExample from '../../../docs/CONTRACTS/examples/report.example.json' with { type: 'json' };
import { checkContract } from '../../src/schemas/contracts';
import { createApiHandler } from '../../src/handlers/api-router';
import { createLogger } from '../../src/logging/logger';
import { apiEvent, TRACE_ID } from './fixtures/events';
import { buildApi, parsed } from './fixtures/api';
import { SETTLEMENT_ID } from './fixtures/case-data';

const getReport = (settlementId: string) =>
  apiEvent({
    routeKey: 'GET /api/reports/{settlementId}',
    pathParameters: { settlementId },
  });

const getRun = (id: string) =>
  apiEvent({ routeKey: 'GET /api/agent-runs/{id}', pathParameters: { id } });

const stored = (
  status: 'pending' | 'running' | 'done' | 'failed',
  createdAt: string,
  id: string,
) => ({
  report_id: id,
  settlement_id: SETTLEMENT_ID,
  land_id: null,
  status,
  created_at: createdAt,
  updated_at: createdAt,
  agent_run_id: null,
  request_hash: 'hash',
});

describe('GET /api/reports/{settlementId}', () => {
  it('answers 404 with the contract error when nothing exists', async () => {
    const { status, body } = parsed(await buildApi().handler(getReport(SETTLEMENT_ID)));
    expect(status).toBe(404);
    expect(body).toEqual({
      code: 'report_not_found',
      message: 'No hay ficha para este campamento.',
      trace_id: TRACE_ID,
    });
    expect(checkContract('api-error', body).valid).toBe(true);
  });

  it('answers the latest job of the settlement without the report while it is not done', async () => {
    const api = buildApi();
    await api.jobs.create(stored('failed', '2026-12-06T10:00:00.000Z', 'report-viejo'));
    await api.jobs.create(stored('running', '2026-12-06T11:59:00.000Z', 'report-nuevo'));
    const { status, body } = parsed(await api.handler(getReport(SETTLEMENT_ID)));
    expect(status).toBe(200);
    expect(body).toMatchObject({ report_id: 'report-nuevo', status: 'running' });
    expect(body).not.toHaveProperty('report');
    expect(checkContract('report-job', body).valid).toBe(true);
  });

  it('presents an abandoned running job as failed with a timeout error without saving it', async () => {
    const api = buildApi();
    await api.jobs.create(stored('running', '2026-12-06T11:00:00.000Z', 'report-colgado'));
    const { status, body } = parsed(await api.handler(getReport(SETTLEMENT_ID)));
    expect(status).toBe(200);
    expect(body).toMatchObject({
      status: 'failed',
      error: { code: 'report_timeout', trace_id: TRACE_ID },
    });
    expect(checkContract('report-job', body).valid).toBe(true);
    expect(api.jobs.items.get('report-colgado')?.status).toBe('running');
  });

  it('keeps a running job inside the stale limit as running', async () => {
    const api = buildApi();
    await api.jobs.create(stored('running', '2026-12-06T11:45:00.000Z', 'report-vivo'));
    expect(parsed(await api.handler(getReport(SETTLEMENT_ID))).body.status).toBe('running');
  });

  it('includes the report read from storage when the job is done', async () => {
    const api = buildApi();
    const report = { ...(reportExample as unknown as Report), id: 'report-listo' };
    await api.jobs.create(stored('done', '2026-12-06T11:00:00.000Z', 'report-listo'));
    await api.artifacts.putReport(report);
    const { status, body } = parsed(await api.handler(getReport(SETTLEMENT_ID)));
    expect(status).toBe(200);
    expect(body.report).toEqual(report);
    expect(checkContract('report-job', body)).toEqual({ valid: true, errors: [] });
  });

  it('fails with an internal error without internals when a done job has no file', async () => {
    const api = buildApi();
    await api.jobs.create(stored('done', '2026-12-06T11:00:00.000Z', 'report-sin-archivo'));
    const { status, body } = parsed(await api.handler(getReport(SETTLEMENT_ID)));
    expect(status).toBe(500);
    expect(body).toMatchObject({ code: 'internal_error', trace_id: TRACE_ID });
    expect(JSON.stringify(body)).not.toContain('report-sin-archivo');
  });

  it('rejects an identifier with path characters', async () => {
    const { status, body } = parsed(await buildApi().handler(getReport('../secreto')));
    expect(status).toBe(400);
    expect(body.code).toBe('invalid_resource_id');
  });
});

describe('GET /api/agent-runs/{id}', () => {
  it('answers the run stored while the agent is working', async () => {
    const api = buildApi();
    const run = { ...(agentRunExample as AgentRun), status: 'running' as const, finished_at: null };
    await api.artifacts.putAgentRun(run);
    const { status, body } = parsed(await api.handler(getRun(run.id)));
    expect(status).toBe(200);
    expect(body).toEqual(run);
    expect(checkContract('agent-run', body).valid).toBe(true);
  });

  it('answers 404 with the contract error when the run does not exist', async () => {
    const { status, body } = parsed(await buildApi().handler(getRun('run-inexistente')));
    expect(status).toBe(404);
    expect(body).toMatchObject({ code: 'agent_run_not_found', trace_id: TRACE_ID });
  });

  it('rejects an identifier with path characters', async () => {
    expect(parsed(await buildApi().handler(getRun('a/b'))).status).toBe(400);
  });
});

describe('router', () => {
  it('answers 503 with the contract error for routes without a handler', async () => {
    const { status, body } = parsed(
      await buildApi().handler(apiEvent({ routeKey: 'POST /api/decisions' })),
    );
    expect(status).toBe(503);
    expect(checkContract('api-error', body).valid).toBe(true);
  });

  it('hides internals and logs structured JSON without payload when a route throws', async () => {
    const lines: string[] = [];
    const logger = createLogger({}, (line) => lines.push(line));
    const handler = createApiHandler(
      {
        'GET /api/boom': async () => {
          throw new Error('detalle interno con secreto-123');
        },
      },
      logger,
    );
    const { status, body } = parsed(await handler(apiEvent({ routeKey: 'GET /api/boom' })));
    expect(status).toBe(500);
    expect(Object.keys(body).sort()).toEqual(['code', 'message', 'trace_id']);
    expect(JSON.stringify(body)).not.toContain('secreto-123');
    expect(lines.join('')).not.toContain('secreto-123');
    expect(JSON.parse(lines[0] as string)).toMatchObject({
      level: 'error',
      event: 'request_failed',
      trace_id: TRACE_ID,
    });
  });
});
