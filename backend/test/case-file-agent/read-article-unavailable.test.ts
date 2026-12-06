import { describe, expect, it } from 'vitest';
import { ArticleUnavailableError } from '../../src/services/case-file-agent/legal-research-port';
import { runCaseFileAgent } from '../../src/services/case-file-agent/run-agent';
import { checkContract } from '../../src/schemas/contracts';
import { fakeLegalResearch } from './fixtures/fake-legal-research';
import {
  FICTIONAL_ROUTE,
  FICTIONAL_ROUTE_SOURCES,
  ROUTE_BASIS_ID,
} from './fixtures/fictional-route';
import { scriptedModel, toolUse, type ScriptedTurn } from './fixtures/scripted-model';

const INPUT = {
  run_id: 'run-ficticio-3',
  report_id: 'report-ficticio-3',
  settlement_id: 'cnc2022-5109001',
  land_id: '05109-1502-593',
  case_context: { commune_code: '05109' },
  route: FICTIONAL_ROUTE,
  known_sources: FICTIONAL_ROUTE_SOURCES,
  available_norms: [{ norm_id: '9999999', title: 'Norma ficticia' }],
  available_documents: [],
};

const readMissingArticle: ScriptedTurn = {
  content: [toolUse('t1', 'leer_articulo', { id_norma: '9999999', articulo: '56' })],
  stop_reason: 'tool_use',
};

const deliver: ScriptedTurn = {
  content: [
    toolUse('d1', 'entregar_ficha', {
      summary: { text: 'Falta el artículo 56.', source_ids: [ROUTE_BASIS_ID] },
      legal_layer: [],
      route_review: [
        { order: 1, status: 'unknown', evidence_source_ids: [] },
        { order: 2, status: 'unknown', evidence_source_ids: [] },
      ],
      missing_data: ['Artículo 56 de la norma 9999999, para el paso 2.'],
    }),
  ],
  stop_reason: 'tool_use',
};

const run = (port = fakeLegalResearch()) => {
  const model = scriptedModel([readMissingArticle, deliver]);
  const result = runCaseFileAgent(INPUT, {
    client: model.client,
    config: {
      reportModel: 'claude-opus-5-5',
      effort: 'medium',
      maxToolCalls: 5,
      maxCostUsd: 1,
      maxTokens: 16_000,
    },
    systemPrompt: 'prompt ficticio',
    port,
    now: () => new Date('2026-12-06T05:00:00-03:00'),
  });
  return { model, result };
};

const toolResultOf = (request?: { messages: Array<{ content: unknown }> }) =>
  (request?.messages.at(-1)?.content as Array<{ is_error?: boolean; content: unknown }>)[0];

describe('leer_articulo without the article in the cache', () => {
  it('tells the model to leave it in missing_data and the run still completes', async () => {
    const { model, result } = run(
      fakeLegalResearch({
        readArticle: async (normId, article) => {
          throw new ArticleUnavailableError(normId, article);
        },
      }),
    );
    const { run: agentRun, delivery } = await result;

    const toolResult = toolResultOf(model.requests[1]);
    expect(toolResult?.is_error).toBeFalsy();
    expect(JSON.stringify(toolResult?.content)).toContain('no está disponible en la caché');
    expect(JSON.stringify(toolResult?.content)).toContain('missing_data');

    expect(agentRun.status).toBe('completed');
    expect(agentRun.steps.find((step) => step.tool === 'leer_articulo')).toMatchObject({
      result: 'error',
      source_ids: [],
    });
    expect(delivery?.missing_data).toContain('Artículo 56 de la norma 9999999, para el paso 2.');
    expect(checkContract('agent-run', agentRun).valid).toBe(true);
  });

  it('still reports any other failure as a tool error', async () => {
    const { model, result } = run(
      fakeLegalResearch({
        readArticle: async () => {
          throw new Error('disco ilegible');
        },
      }),
    );
    await result;
    expect(toolResultOf(model.requests[1])?.is_error).toBe(true);
  });
});
