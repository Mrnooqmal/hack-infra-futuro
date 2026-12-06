import { describe, expect, it } from 'vitest';
import demoCases from '../../../config/case-file-demo.json' with { type: 'json' };
import { loadAllowedSettlementIds } from '../../src/config/demo-cases';
import { checkContract } from '../../src/schemas/contracts';
import { apiEvent, TRACE_ID } from './fixtures/events';
import { buildApi, parsed } from './fixtures/api';
import { memoryQueue } from './fixtures/memory';
import { SETTLEMENT_ID } from './fixtures/case-data';

const post = (body: unknown, key = 'llave-0001') =>
  apiEvent({ routeKey: 'POST /api/reports', body, headers: { 'idempotency-key': key } });

describe('POST /api/reports allowlist', () => {
  it('answers 403 with the contract error for a settlement outside the demo cases', async () => {
    const queue = memoryQueue();
    const api = buildApi(queue);
    const { status, body } = parsed(
      await api.handler(post({ settlement_id: 'cnc2022-999999', land_id: null })),
    );
    expect(status).toBe(403);
    expect(body).toEqual({
      code: 'report_not_allowed',
      message: 'Por ahora solo se pueden generar fichas de los campamentos de la demostración.',
      trace_id: TRACE_ID,
    });
    expect(checkContract('api-error', body).valid).toBe(true);
    expect(api.jobs.items.size).toBe(0);
    expect(queue.messages).toHaveLength(0);
  });

  it('keeps answering 400 before 403 when the body or the id is malformed', async () => {
    const api = buildApi();
    expect(parsed(await api.handler(post({ land_id: null }))).status).toBe(400);
    expect(parsed(await api.handler(post({ settlement_id: '../x' }))).status).toBe(400);
  });

  it('accepts a listed settlement', async () => {
    const api = buildApi();
    const { status } = parsed(await api.handler(post({ settlement_id: SETTLEMENT_ID })));
    expect(status).toBe(202);
  });
});

describe('loadAllowedSettlementIds', () => {
  it('reads every settlement id from config/case-file-demo.json', () => {
    const allowed = loadAllowedSettlementIds();
    expect(allowed.size).toBe(demoCases.cases.length);
    demoCases.cases.forEach((demoCase) => expect(allowed.has(demoCase.settlement_id)).toBe(true));
  });

  it('rejects a config without cases or with an empty id', () => {
    expect(() => loadAllowedSettlementIds({ cases: [] })).toThrow();
    expect(() => loadAllowedSettlementIds({ cases: [{ settlement_id: '' }] })).toThrow();
    expect(() => loadAllowedSettlementIds({})).toThrow();
  });
});
