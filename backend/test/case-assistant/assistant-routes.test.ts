import type { Report } from '@hif/contracts';
import { describe, expect, it, vi } from 'vitest';
import { CASE_ASSISTANT_TEXTS } from '../../src/constants/case-assistant';
import { createApiHandler } from '../../src/handlers/api-router';
import { buildAssistantRoutes } from '../../src/handlers/assistant-routes';
import type { CaseAssistantModel } from '../../src/integrations/anthropic/case-assistant';
import { createLogger } from '../../src/logging/logger';
import type { StoredJob } from '../../src/repositories/report-jobs-repository';
import { checkContract } from '../../src/schemas/contracts';
import { memoryCaseDocuments, storedDocument } from '../case-documents/fixtures/api';
import { baseReport, CIP_STEP, reviewed, SETTLEMENT_ID } from '../report-updates/fixtures';
import { apiEvent } from '../reports/fixtures/events';
import { parsed } from '../reports/fixtures/api';
import { memoryArtifacts, memoryJobs } from '../reports/fixtures/memory';

const REPORT_ID = 'report-miraflores';
const QUESTION = '¿Qué me falta?';

const doneJob = (status: StoredJob['status'] = 'done'): StoredJob => ({
  report_id: REPORT_ID,
  settlement_id: SETTLEMENT_ID,
  land_id: null,
  status,
  created_at: '2026-12-06T11:00:00.000Z',
  updated_at: '2026-12-06T11:00:00.000Z',
  agent_run_id: null,
  request_hash: 'hash',
});

const answering = (answer: Awaited<ReturnType<CaseAssistantModel>>) =>
  vi.fn<CaseAssistantModel>(async () => answer);

const build = async (
  ask: CaseAssistantModel,
  options: { report?: Report | null; status?: StoredJob['status'] } = {},
) => {
  const jobs = memoryJobs();
  const artifacts = memoryArtifacts();
  const documents = memoryCaseDocuments();
  const report = options.report === undefined ? { ...baseReport(), id: REPORT_ID } : options.report;
  if (report) {
    await jobs.create(doneJob(options.status));
    await artifacts.putReport(report);
  }
  await documents.create(
    storedDocument({
      settlement_id: SETTLEMENT_ID,
      status: 'ready',
      review: reviewed('cip-1', 'meets_with_observations', [CIP_STEP]).review,
    }),
  );
  const logLines: string[] = [];
  const logger = createLogger({}, (line) => logLines.push(line));
  const handler = createApiHandler(
    buildAssistantRoutes({
      query: jobs,
      artifacts,
      documents,
      ask,
      allowedSettlementIds: new Set([SETTLEMENT_ID]),
    }),
    logger,
  );
  return { handler, logLines };
};

const ask = (body: unknown) => apiEvent({ routeKey: 'POST /api/voice/query', body });

const validSource = () => baseReport().sources[0]?.id ?? '';

describe('POST /api/voice/query', () => {
  it('answers with the sources of the report and drops invented ones', async () => {
    const model = answering({
      answerable: true,
      answer: 'Faltan la transferencia, el CIP y la factibilidad sanitaria.',
      sourceIds: [validSource(), 'web:fuente-inventada'],
    });
    const { handler } = await build(model);
    const { status, body } = parsed(
      await handler(ask({ settlement_id: SETTLEMENT_ID, question: QUESTION })),
    );
    expect(status).toBe(200);
    expect(body).toEqual({
      answer: 'Faltan la transferencia, el CIP y la factibilidad sanitaria.',
      source_ids: [validSource()],
    });
    expect(checkContract('voice-query-response', body).valid).toBe(true);
  });

  it('sends the model only the case file: briefing, steps, document verdicts and sources', async () => {
    const model = answering({ answerable: true, answer: 'Respuesta.', sourceIds: [validSource()] });
    const { handler } = await build(model);
    await handler(ask({ settlement_id: SETTLEMENT_ID, question: QUESTION }));
    const [caseFile, question] = model.mock.calls[0] ?? [];
    expect(question).toBe(QUESTION);
    expect(Object.keys(caseFile as object).sort()).toEqual(
      [
        'briefing',
        'campamento',
        'conteos',
        'coverage',
        'documents',
        'missing_data',
        'sources',
        'steps',
        'terreno_propuesto',
      ].sort(),
    );
    expect((caseFile as { documents: unknown[] }).documents).toHaveLength(1);
  });

  it('answers a fixed text without calling the model when there is no finished report', async () => {
    const model = answering(null);
    const { handler } = await build(model, { report: null });
    const { body } = parsed(
      await handler(ask({ settlement_id: SETTLEMENT_ID, question: QUESTION })),
    );
    expect(body).toEqual({ answer: CASE_ASSISTANT_TEXTS.noReport, source_ids: [] });
    expect(model).not.toHaveBeenCalled();
  });

  it('answers a fixed text when the question is outside the case file', async () => {
    const { handler } = await build(answering({ answerable: false, answer: '', sourceIds: [] }));
    const { body } = parsed(
      await handler(ask({ settlement_id: SETTLEMENT_ID, question: '¿Quién ganó el partido?' })),
    );
    expect(body).toEqual({ answer: CASE_ASSISTANT_TEXTS.outOfScope, source_ids: [] });
  });

  it('rejects an answer that cites no source of the report', async () => {
    const { handler } = await build(
      answering({
        answerable: true,
        answer: 'El plazo es de 30 días.',
        sourceIds: ['web:inventada'],
      }),
    );
    const { body } = parsed(
      await handler(ask({ settlement_id: SETTLEMENT_ID, question: QUESTION })),
    );
    expect(body).toEqual({ answer: CASE_ASSISTANT_TEXTS.unsupported, source_ids: [] });
  });

  it.each([
    ['an empty question', { settlement_id: SETTLEMENT_ID, question: '   ' }],
    ['a question over the limit', { settlement_id: SETTLEMENT_ID, question: 'a'.repeat(501) }],
    ['a missing question', { settlement_id: SETTLEMENT_ID }],
  ])('answers 400 without calling the model for %s', async (_, body) => {
    const model = answering(null);
    const { handler } = await build(model);
    const { status } = parsed(await handler(ask(body)));
    expect(status).toBe(400);
    expect(model).not.toHaveBeenCalled();
  });

  it('refuses a settlement outside the demo without calling the model', async () => {
    const model = answering(null);
    const { handler } = await build(model);
    const { status } = parsed(
      await handler(ask({ settlement_id: 'cnc2022-999999', question: QUESTION })),
    );
    expect(status).toBeGreaterThanOrEqual(400);
    expect(model).not.toHaveBeenCalled();
  });

  it('keeps the question and the answer out of the logs', async () => {
    const { handler, logLines } = await build(
      answering({ answerable: true, answer: 'Respuesta reservada.', sourceIds: [validSource()] }),
    );
    await handler(ask({ settlement_id: SETTLEMENT_ID, question: 'Pregunta privada' }));
    const logs = logLines.join('\n');
    expect(logs).not.toContain('Pregunta privada');
    expect(logs).not.toContain('Respuesta reservada');
    expect(logs).toContain('case_question_answered');
  });
});
