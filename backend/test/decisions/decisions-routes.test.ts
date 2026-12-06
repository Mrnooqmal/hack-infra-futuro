import type { DecisionRecord } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import requestExample from '../../../docs/CONTRACTS/examples/decision-request.example.json' with { type: 'json' };
import { loadDecisionsApiConfig } from '../../src/config/decisions-api';
import { createApiHandler } from '../../src/handlers/api-router';
import { buildDecisionRoutes } from '../../src/handlers/decisions-routes';
import { createLogger } from '../../src/logging/logger';
import { checkContract } from '../../src/schemas/contracts';
import { contentHashOf } from '../../src/services/decisions/create-decision';
import { parsed } from '../reports/fixtures/api';
import { apiEvent, TRACE_ID } from '../reports/fixtures/events';

const buildDecisionsApi = () => {
  const items = new Map<string, DecisionRecord>();
  const objects = new Map<string, DecisionRecord>();
  const logLines: string[] = [];
  const logger = createLogger({}, (line) => logLines.push(line));
  const handler = createApiHandler(
    buildDecisionRoutes({
      decisions: {
        create: async (decision) => {
          if (items.has(decision.id)) {
            return false;
          }
          items.set(decision.id, structuredClone(decision));
          return true;
        },
        get: async (id) => structuredClone(items.get(id) ?? null),
      },
      artifacts: {
        putDecision: async (decision) => {
          objects.set(decision.id, structuredClone(decision));
        },
      },
    }),
    logger,
  );
  return { handler, items, objects, logLines };
};

const post = (body: unknown, key: string | null = 'llave-1') =>
  apiEvent({
    routeKey: 'POST /api/decisions',
    body,
    headers: key ? { 'idempotency-key': key } : {},
  });

const get = (id: string) =>
  apiEvent({ routeKey: 'GET /api/decisions/{id}', pathParameters: { id } });

describe('POST /api/decisions', () => {
  it('creates the record with a server id and hash and stores it in the table and the bucket', async () => {
    const api = buildDecisionsApi();
    const { status, body } = parsed(await api.handler(post(requestExample)));
    expect(status).toBe(201);
    expect(body).toEqual({
      id: expect.stringMatching(/^decision-/),
      content_hash: contentHashOf(requestExample as never),
    });
    expect(api.items.get(body.id as string)).toMatchObject(requestExample);
    expect(api.objects.get(body.id as string)).toEqual(api.items.get(body.id as string));
  });

  it('returns the same answer without repeating the effect when the key is repeated', async () => {
    const api = buildDecisionsApi();
    const first = parsed(await api.handler(post(requestExample)));
    const second = parsed(await api.handler(post(requestExample)));
    expect(second).toEqual(first);
    expect(api.items.size).toBe(1);
  });

  it('answers 409 when the key is reused with a different request', async () => {
    const api = buildDecisionsApi();
    await api.handler(post(requestExample));
    const other = { ...requestExample, decided_by_role: 'otro rol' };
    const { status, body } = parsed(await api.handler(post(other)));
    expect(status).toBe(409);
    expect(body.code).toBe('idempotency_key_conflict');
  });

  it('requires the idempotency key', async () => {
    const { status, body } = parsed(await buildDecisionsApi().handler(post(requestExample, null)));
    expect(status).toBe(400);
    expect(body.code).toBe('idempotency_key_required');
  });

  it.each([
    ['a body that is not JSON', undefined],
    ['a missing required field', { ...requestExample, decided_by_role: undefined }],
    ['an unknown field', { ...requestExample, content_hash: 'forzado' }],
    ['an invalid decision type', { ...requestExample, decision: { type: 'otra' } }],
    ['a weight above one', { ...requestExample, weights: { risk: 2 } }],
  ])('rejects %s', async (_name, body) => {
    const api = buildDecisionsApi();
    const event =
      body === undefined
        ? apiEvent({
            routeKey: 'POST /api/decisions',
            rawBody: '{no es json',
            headers: { 'idempotency-key': 'llave-1' },
          })
        : post(body);
    const { status, body: answer } = parsed(await api.handler(event));
    expect(status).toBe(400);
    expect(answer).toEqual({
      code: 'invalid_request',
      message: 'La solicitud no es válida. Revisa los datos enviados.',
      trace_id: TRACE_ID,
    });
    expect(api.items.size).toBe(0);
  });

  it('rejects resource ids with unsafe characters', async () => {
    const { status, body } = parsed(
      await buildDecisionsApi().handler(post({ ...requestExample, settlement_id: '../secreto' })),
    );
    expect(status).toBe(400);
    expect(body.code).toBe('invalid_resource_id');
  });

  it('keeps the justification out of the logs', async () => {
    const api = buildDecisionsApi();
    const justification = 'texto libre que no debe aparecer en logs';
    await api.handler(
      post({
        ...requestExample,
        decision: { ...requestExample.decision, justification },
      }),
    );
    expect(api.logLines.join('')).not.toContain(justification);
  });
});

describe('GET /api/decisions/{id}', () => {
  it('returns the stored record, valid against the contract, with a hash that matches its content', async () => {
    const api = buildDecisionsApi();
    const created = parsed(await api.handler(post(requestExample))).body;
    const { status, body } = parsed(await api.handler(get(created.id as string)));
    expect(status).toBe(200);
    expect(checkContract('decision', body).valid).toBe(true);
    const content = Object.fromEntries(
      Object.entries(body).filter(([key]) => key !== 'id' && key !== 'content_hash'),
    );
    expect(contentHashOf(content as never)).toBe(body.content_hash);
  });

  it('changes the hash when the content is altered', async () => {
    const original = contentHashOf(requestExample as never);
    const altered = contentHashOf({ ...requestExample, decided_by_role: 'otro rol' } as never);
    expect(altered).not.toBe(original);
  });

  it('does not depend on the order of the keys', () => {
    const reversed = Object.fromEntries(Object.entries(requestExample).reverse());
    expect(contentHashOf(reversed as never)).toBe(contentHashOf(requestExample as never));
  });

  it('answers 404 with the contract error when the record does not exist', async () => {
    const { status, body } = parsed(await buildDecisionsApi().handler(get('no-existe')));
    expect(status).toBe(404);
    expect(body).toEqual({
      code: 'decision_not_found',
      message: 'No hay un acta de decisión con este identificador.',
      trace_id: TRACE_ID,
    });
    expect(checkContract('api-error', body).valid).toBe(true);
  });
});

describe('decisions configuration', () => {
  it('names the missing variable', () => {
    expect(() => loadDecisionsApiConfig({})).toThrow('DECISIONS_TABLE_NAME');
  });
});
