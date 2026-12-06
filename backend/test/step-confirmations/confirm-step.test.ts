import type { Report, StepConfirmation } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { checkContract } from '../../src/schemas/contracts';
import { confirmationHashOf } from '../../src/services/step-confirmations/confirm-step';
import { parsed } from '../reports/fixtures/api';
import { SETTLEMENT_ID, stepById } from '../report-updates/fixtures';
import {
  buildApi,
  CIP_STEP,
  confirmBody,
  NOTE,
  NOW,
  post,
  REPORT_ID,
  RISK_STEP,
  ROLE,
} from './fixtures';

const record = (body: Record<string, unknown>): StepConfirmation => body as never;

describe('POST /api/reports/{settlementId}/steps/{stepId}/confirmations', () => {
  it('confirms a step: sets met, notes the person, adds the manual source and bumps the revision', async () => {
    const api = buildApi();
    const before = api.current();
    const { status, body } = parsed(await api.handler(post(confirmBody())));
    const confirmation = record(body);
    expect(status).toBe(201);
    expect(checkContract('step-confirmation', body).valid).toBe(true);
    expect(confirmation).toMatchObject({
      settlement_id: SETTLEMENT_ID,
      report_id: REPORT_ID,
      step_id: CIP_STEP,
      decision: 'confirm',
      status_before: stepById(before, CIP_STEP).status,
      status_after: 'met',
      report_revision: (before.revision ?? 1) + 1,
      confirmed_at: NOW.toISOString(),
    });
    const after = api.current();
    const step = stepById(after, CIP_STEP);
    expect(step.status).toBe('met');
    expect(step.status_note).toMatchObject({
      origin: 'person',
      document_id: null,
      source_ids: [`manual:step-confirmation:${confirmation.id}`],
      updated_at: NOW.toISOString(),
    });
    expect(step.evidence_source_ids).toEqual(stepById(before, CIP_STEP).evidence_source_ids);
    expect(after.revision).toBe(confirmation.report_revision);
    expect(after.updated_at).toBe(NOW.toISOString());
    expect(
      after.sources.find((source) => source.id === step.status_note?.source_ids[0]),
    ).toMatchObject({
      type: 'manual',
      excerpt: expect.stringContaining(confirmation.content_hash),
    });
    expect(checkContract('report', after).valid).toBe(true);
  });

  it('rejects a step: sets missing', async () => {
    const api = buildApi();
    const { status, body } = parsed(
      await api.handler(post({ ...confirmBody(), decision: 'reject' })),
    );
    expect(status).toBe(201);
    expect(record(body).status_after).toBe('missing');
    expect(stepById(api.current(), CIP_STEP).status).toBe('missing');
  });

  it('recalculates the briefing after the change', async () => {
    const api = buildApi();
    const before = api.current().briefing;
    await api.handler(post(confirmBody()));
    expect(api.current().briefing?.progress.met).toBeGreaterThanOrEqual(before?.progress.met ?? 0);
    expect(api.current().briefing).not.toEqual(before);
  });

  it('stores a record whose hash can be recomputed without id and hash', async () => {
    const api = buildApi();
    const { body } = parsed(await api.handler(post(confirmBody({ note: NOTE }))));
    const { id, content_hash: hash, ...unsealed } = record(body);
    expect(api.records.get(id)).toEqual(record(body));
    expect(confirmationHashOf(unsealed)).toBe(hash);
  });

  it('keeps the personal note out of the report, the response of other steps and the logs', async () => {
    const api = buildApi();
    await api.handler(post(confirmBody({ note: NOTE })));
    expect(JSON.stringify(api.current())).not.toContain(NOTE);
    expect(api.logLines.join('\n')).not.toContain(NOTE);
    expect(api.logLines.join('\n')).not.toContain(ROLE);
    expect(api.logLines.join('\n')).toContain('step_confirmed');
  });

  it('returns the same record without repeating the effect when the key is repeated', async () => {
    const api = buildApi();
    const first = parsed(await api.handler(post(confirmBody())));
    const second = parsed(await api.handler(post(confirmBody())));
    expect(second).toEqual(first);
    expect(api.writes).toHaveLength(1);
    expect(api.records.size).toBe(1);
  });

  it('answers 409 when the key is reused with another request', async () => {
    const api = buildApi();
    await api.handler(post(confirmBody()));
    const { status, body } = parsed(
      await api.handler(post({ ...confirmBody(), decision: 'reject' })),
    );
    expect(status).toBe(409);
    expect(body.code).toBe('idempotency_key_conflict');
  });

  it('requires the Idempotency-Key header', async () => {
    const api = buildApi();
    const { status, body } = parsed(await api.handler(post(confirmBody(), { key: null })));
    expect(status).toBe(400);
    expect(body.code).toBe('idempotency_key_required');
  });

  it.each([
    ['an unknown decision', { decision: 'maybe', confirmed_by_role: ROLE }],
    ['a role that is too short', { decision: 'confirm', confirmed_by_role: 'ab' }],
    ['an extra field', { ...confirmBody(), name: 'Alguien' }],
    ['a note over the limit', confirmBody({ note: 'x'.repeat(1001) })],
  ])('rejects %s', async (_name, body) => {
    const api = buildApi();
    const { status, body: error } = parsed(await api.handler(post(body)));
    expect(status).toBe(400);
    expect(error.code).toBe('invalid_request');
    expect(api.writes).toHaveLength(0);
  });

  it('rejects a malformed path parameter', async () => {
    const api = buildApi();
    const { status, body } = parsed(
      await api.handler(post(confirmBody(), { stepId: 'paso con espacios' })),
    );
    expect(status).toBe(400);
    expect(body.code).toBe('invalid_resource_id');
  });
});

describe('errors of the confirmation', () => {
  it('answers 404 when the settlement has no finished report', async () => {
    const api = buildApi({ job: null });
    const { status, body } = parsed(await api.handler(post(confirmBody())));
    expect(status).toBe(404);
    expect(body.code).toBe('report_not_found');
  });

  it('answers 404 when the job is not done yet', async () => {
    const api = buildApi({
      job: { report_id: REPORT_ID, settlement_id: SETTLEMENT_ID, status: 'running' } as never,
    });
    expect(parsed(await api.handler(post(confirmBody()))).status).toBe(404);
  });

  it('answers 404 when the report has no such step', async () => {
    const api = buildApi();
    const { status, body } = parsed(
      await api.handler(post(confirmBody(), { stepId: 'no_existe' })),
    );
    expect(status).toBe(404);
    expect(body.code).toBe('step_not_found');
  });

  it('answers 409 report_changed when the revision seen is not the current one', async () => {
    const api = buildApi();
    const current = api.current().revision ?? 1;
    const { status, body } = parsed(
      await api.handler(post(confirmBody({ report_revision: current + 1 }))),
    );
    expect(status).toBe(409);
    expect(body.code).toBe('report_changed');
    expect(api.writes).toHaveLength(0);
  });

  it('accepts the revision when it matches', async () => {
    const api = buildApi();
    const current = api.current().revision ?? 1;
    const { status } = parsed(await api.handler(post(confirmBody({ report_revision: current }))));
    expect(status).toBe(201);
  });

  it('retries a write conflict when no revision was given', async () => {
    const api = buildApi({ conflicts: 1 });
    expect(parsed(await api.handler(post(confirmBody()))).status).toBe(201);
    expect(api.writes).toHaveLength(1);
  });

  it('answers 409 report_changed when the write conflicts and a revision was given', async () => {
    const api = buildApi({ conflicts: 1 });
    const current = api.current().revision ?? 1;
    const { status, body } = parsed(
      await api.handler(post(confirmBody({ report_revision: current }))),
    );
    expect(status).toBe(409);
    expect(body.code).toBe('report_changed');
  });

  it('gives up with report_changed after repeated write conflicts', async () => {
    const api = buildApi({ conflicts: 10 });
    const { status, body } = parsed(await api.handler(post(confirmBody())));
    expect(status).toBe(409);
    expect(body.code).toBe('report_changed');
    expect(api.records.size).toBe(0);
  });
});

describe('steps fixed by the risk rule', () => {
  const lockedApi = () => {
    const api = buildApi();
    expect(stepById(api.current(), RISK_STEP).status_note?.origin).toBe('risk_rule');
    return api;
  };

  it('does not allow confirming them', async () => {
    const api = lockedApi();
    const { status, body } = parsed(await api.handler(post(confirmBody(), { stepId: RISK_STEP })));
    expect(status).toBe(409);
    expect(body.code).toBe('risk_locked');
    expect(api.writes).toHaveLength(0);
  });

  it('allows rejecting them', async () => {
    const api = lockedApi();
    const { status } = parsed(
      await api.handler(post({ ...confirmBody(), decision: 'reject' }, { stepId: RISK_STEP })),
    );
    expect(status).toBe(201);
    const step = stepById(api.current() as Report, RISK_STEP);
    expect(step.status).toBe('missing');
    expect(step.status_note?.origin).toBe('person');
  });
});
