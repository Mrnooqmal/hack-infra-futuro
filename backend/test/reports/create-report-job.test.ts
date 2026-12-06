import { describe, expect, it } from 'vitest';
import { checkContract } from '../../src/schemas/contracts';
import { apiEvent, TRACE_ID } from './fixtures/events';
import { buildApi, parsed } from './fixtures/api';
import { memoryQueue } from './fixtures/memory';
import { LAND_ID, SETTLEMENT_ID } from './fixtures/case-data';

const post = (body: unknown, key?: string) =>
  apiEvent({
    routeKey: 'POST /api/reports',
    body,
    headers: key ? { 'idempotency-key': key } : {},
  });

const REQUEST = { settlement_id: SETTLEMENT_ID, land_id: LAND_ID };

describe('POST /api/reports', () => {
  it('creates a pending job, enqueues it and answers 202 with a contract job', async () => {
    const api = buildApi();
    const { status, body } = parsed(await api.handler(post(REQUEST, 'llave-0001')));
    expect(status).toBe(202);
    expect(checkContract('report-job', body)).toEqual({ valid: true, errors: [] });
    expect(body).toMatchObject({
      status: 'pending',
      settlement_id: SETTLEMENT_ID,
      land_id: LAND_ID,
    });
    expect(body).not.toHaveProperty('request_hash');
    expect(api.queue.messages).toEqual([{ report_id: body.report_id }]);
    expect(api.jobs.items.get(body.report_id as string)?.status).toBe('pending');
  });

  it('answers the same job without enqueueing again when the key and body repeat', async () => {
    const api = buildApi();
    const first = parsed(await api.handler(post(REQUEST, 'llave-0001')));
    const second = parsed(await api.handler(post({ ...REQUEST }, 'llave-0001')));
    expect(second.status).toBe(202);
    expect(second.body).toEqual(first.body);
    expect(api.queue.messages).toHaveLength(1);
    expect(api.jobs.items.size).toBe(1);
  });

  it('treats a missing land_id and a null land_id as the same body', async () => {
    const api = buildApi();
    const first = parsed(await api.handler(post({ settlement_id: SETTLEMENT_ID }, 'llave-0002')));
    const second = parsed(
      await api.handler(post({ settlement_id: SETTLEMENT_ID, land_id: null }, 'llave-0002')),
    );
    expect(second.status).toBe(202);
    expect(second.body.report_id).toBe(first.body.report_id);
  });

  it('answers 409 with the contract error when the key is reused with another body', async () => {
    const api = buildApi();
    await api.handler(post(REQUEST, 'llave-0001'));
    const { status, body } = parsed(
      await api.handler(post({ settlement_id: 'cnc2022-otro' }, 'llave-0001')),
    );
    expect(status).toBe(409);
    expect(body).toMatchObject({ code: 'idempotency_key_conflict', trace_id: TRACE_ID });
    expect(checkContract('api-error', body).valid).toBe(true);
    expect(api.queue.messages).toHaveLength(1);
  });

  it('creates one job when the same request arrives twice at once', async () => {
    const api = buildApi();
    const [first, second] = await Promise.all([
      api.handler(post(REQUEST, 'llave-0003')),
      api.handler(post(REQUEST, 'llave-0003')),
    ]);
    expect(parsed(first).body.report_id).toBe(parsed(second).body.report_id);
    expect(api.jobs.items.size).toBe(1);
    expect(api.queue.messages).toHaveLength(1);
  });

  it('creates different jobs for different keys', async () => {
    const api = buildApi();
    await api.handler(post(REQUEST, 'llave-0001'));
    await api.handler(post(REQUEST, 'llave-0002'));
    expect(api.jobs.items.size).toBe(2);
    expect(api.queue.messages).toHaveLength(2);
  });

  it('marks the job failed with a contract error when enqueueing fails and keeps the key', async () => {
    const api = buildApi(memoryQueue(new Error('cola caída')));
    const failure = parsed(await api.handler(post(REQUEST, 'llave-0001')));
    expect(failure.status).toBe(500);
    expect(failure.body).toMatchObject({ code: 'report_enqueue_failed', trace_id: TRACE_ID });
    const [stored] = [...api.jobs.items.values()];
    expect(stored?.status).toBe('failed');
    expect(stored?.error).toMatchObject({ code: 'report_enqueue_failed', trace_id: TRACE_ID });

    const replay = parsed(await api.handler(post(REQUEST, 'llave-0001')));
    expect(replay.status).toBe(202);
    expect(replay.body).toMatchObject({
      status: 'failed',
      error: { code: 'report_enqueue_failed' },
    });
    expect(checkContract('report-job', replay.body).valid).toBe(true);
    expect(api.jobs.items.size).toBe(1);
  });

  it('requires a valid Idempotency-Key header', async () => {
    const api = buildApi();
    const missing = parsed(await api.handler(post(REQUEST)));
    const invalid = parsed(await api.handler(post(REQUEST, 'llave con espacios')));
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe('idempotency_key_required');
    expect(invalid.status).toBe(400);
    expect(api.jobs.items.size).toBe(0);
  });

  it.each([
    ['unknown field', { settlement_id: SETTLEMENT_ID, extra: 1 }],
    ['missing settlement_id', { land_id: LAND_ID }],
    ['wrong type', { settlement_id: 5 }],
    ['not an object', ['x']],
  ])('rejects a body with %s', async (_label, body) => {
    const api = buildApi();
    const { status, body: error } = parsed(await api.handler(post(body, 'llave-0001')));
    expect(status).toBe(400);
    expect(error).toMatchObject({ code: 'invalid_request', trace_id: TRACE_ID });
    expect(api.queue.messages).toHaveLength(0);
  });

  it('rejects a body that is not JSON', async () => {
    const api = buildApi();
    const event = apiEvent({
      routeKey: 'POST /api/reports',
      rawBody: '{no es json',
      headers: { 'idempotency-key': 'llave-0001' },
    });
    expect(parsed(await api.handler(event)).status).toBe(400);
  });

  it.each([
    ['an empty id', ''],
    ['path traversal with null byte and markup', '../../etc/passwd\u0000<script>'],
    ['a 600 KB id', 'a'.repeat(600 * 1024)],
    ['unusual characters', 'cnc 2022/ñ;drop'],
  ])('rejects %s in settlement_id and land_id', async (_label, value) => {
    const api = buildApi();
    const bySettlement = parsed(await api.handler(post({ settlement_id: value }, 'llave-0001')));
    const byLand = parsed(
      await api.handler(post({ settlement_id: SETTLEMENT_ID, land_id: value }, 'llave-0002')),
    );
    expect(bySettlement.status).toBe(400);
    expect(bySettlement.body.code).toBe('invalid_resource_id');
    expect(byLand.status).toBe(400);
    expect(byLand.body.code).toBe('invalid_resource_id');
    expect(api.jobs.items.size).toBe(0);
    expect(api.queue.messages).toHaveLength(0);
  });

  it('requeues once a replayed pending job that was never enqueued', async () => {
    const clock = { now: new Date('2026-12-06T12:00:00.000Z') };
    const queue = memoryQueue();
    const api = buildApi(queue, clock);
    const first = parsed(await api.handler(post(REQUEST, 'llave-0001')));
    queue.messages.length = 0;
    clock.now = new Date('2026-12-06T12:01:00.000Z');
    await api.handler(post(REQUEST, 'llave-0001'));
    expect(queue.messages).toHaveLength(0);
    clock.now = new Date('2026-12-06T12:05:00.000Z');
    const [a, b] = await Promise.all([
      api.handler(post(REQUEST, 'llave-0001')),
      api.handler(post(REQUEST, 'llave-0001')),
    ]);
    expect(parsed(a).body.report_id).toBe(first.body.report_id);
    expect(parsed(b).status).toBe(202);
    expect(queue.messages).toEqual([{ report_id: first.body.report_id }]);
    await api.handler(post(REQUEST, 'llave-0001'));
    expect(queue.messages).toHaveLength(1);
  });
});
