import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCaseFileAgent } from '../../src/services/case-file-agent/run-agent';
import { checkContract } from '../../src/schemas/contracts';
import { fakeLegalResearch } from './fixtures/fake-legal-research';
import {
  FICTIONAL_ROUTE,
  FICTIONAL_ROUTE_SOURCES,
  ROUTE_BASIS_ID,
} from './fixtures/fictional-route';
import { scriptedModel, toolUse, type ScriptedTurn } from './fixtures/scripted-model';

const DICTAMEN_ID = 'contraloria_dictamen:E000001N26';

const REPORT_EXAMPLE = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../docs/CONTRACTS/examples/report.example.json'),
    'utf-8',
  ),
) as Record<string, unknown>;

const INPUT = {
  run_id: 'run-ficticio-2',
  report_id: 'report-ficticio-2',
  settlement_id: 'cnc2022-5109001',
  land_id: '05109-1502-593',
  case_context: { commune_code: '05109' },
  route: FICTIONAL_ROUTE,
  known_sources: FICTIONAL_ROUTE_SOURCES,
  available_norms: [{ norm_id: '9999999', title: 'Norma ficticia' }],
  available_documents: [{ slug: 'ordenanza-ficticia', title: 'Ordenanza ficticia' }],
};

const delivery = (overrides: Record<string, unknown> = {}) => ({
  summary: { text: 'El terreno fiscal puede destinarse al SERVIU.', source_ids: [DICTAMEN_ID] },
  legal_layer: [
    { kind: 'dictamen', statement: 'Procede la destinación.', source_ids: [DICTAMEN_ID] },
  ],
  route_review: [
    { order: 1, status: 'met', evidence_source_ids: [ROUTE_BASIS_ID] },
    { order: 2, status: 'missing', evidence_source_ids: [] },
  ],
  missing_data: ['Decreto de destinación del terreno.'],
  ...overrides,
});

const search: ScriptedTurn = {
  content: [toolUse('t1', 'buscar_dictamenes', { consulta: 'destinación' })],
  stop_reason: 'tool_use',
};

const deliver = (id: string, input: Record<string, unknown>): ScriptedTurn => ({
  content: [toolUse(id, 'entregar_ficha', input)],
  stop_reason: 'tool_use',
});

const done: ScriptedTurn = {
  content: [{ type: 'text', text: 'Entregada.' }],
  stop_reason: 'end_turn',
};

const run = (turns: ScriptedTurn[]) => {
  const model = scriptedModel(turns);
  const result = runCaseFileAgent(INPUT, {
    client: model.client,
    config: {
      reportModel: 'claude-opus-5-5',
      effort: 'medium',
      maxToolCalls: 1,
      maxCostUsd: 1,
      maxTokens: 16_000,
    },
    systemPrompt: 'prompt ficticio',
    port: fakeLegalResearch(),
    now: () => new Date('2026-12-05T22:00:00-03:00'),
  });
  return { model, result };
};

const lastToolResult = (request?: { messages: Array<{ content: unknown }> }) =>
  (request?.messages.at(-1)?.content as Array<{ is_error?: boolean; content: unknown }>)[0];

describe('entregar_ficha', () => {
  it('completes the run with a contract-valid route and only cited sources', async () => {
    const { result } = run([search, deliver('d1', delivery()), done]);
    const { run: agentRun, delivery: delivered, sources } = await result;

    expect(agentRun.status).toBe('completed');
    expect(checkContract('agent-run', agentRun).valid).toBe(true);
    expect(
      delivered?.procedure_route?.steps.map((step) => [step.status, step.requirement]),
    ).toEqual([
      ['met', FICTIONAL_ROUTE.steps[0]?.requirement],
      ['missing', FICTIONAL_ROUTE.steps[1]?.requirement],
    ]);
    expect(sources.map((source) => source.id).sort()).toEqual([DICTAMEN_ID, ROUTE_BASIS_ID]);

    const report = {
      ...REPORT_EXAMPLE,
      summary: delivered?.summary,
      legal_layer: delivered?.legal_layer,
      procedure_route: delivered?.procedure_route,
      missing_data: delivered?.missing_data,
      drafts: delivered?.drafts,
      sources,
      agent_run_id: agentRun.id,
    };
    expect(checkContract('report', report)).toEqual({ valid: true, errors: [] });
    expect(agentRun.steps.filter((step) => step.kind === 'check_requirement')).toHaveLength(2);
  });

  it('ends the run as soon as the delivery is accepted, without another model call', async () => {
    const { model, result } = run([search, deliver('d1', delivery()), done]);
    const { run: agentRun } = await result;
    expect(agentRun.status).toBe('completed');
    expect(model.requests).toHaveLength(2);
  });

  it('does not count the delivery against the research tool limit', async () => {
    const { result } = run([search, deliver('d1', delivery()), done]);
    const { run: agentRun } = await result;
    expect(agentRun.usage.tool_calls).toBe(1);
    expect(agentRun.status).toBe('completed');
  });

  it('rejects an invented source and accepts the corrected delivery', async () => {
    const invented = delivery({
      summary: {
        text: 'Afirmación sin fuente real.',
        source_ids: ['court_ruling:inventado:1-2026'],
      },
    });
    const { model, result } = run([
      search,
      deliver('d1', invented),
      deliver('d2', delivery()),
      done,
    ]);
    const { run: agentRun } = await result;

    const rejection = lastToolResult(model.requests[2]);
    expect(rejection?.is_error).toBe(true);
    expect(JSON.stringify(rejection?.content)).toContain('court_ruling:inventado:1-2026');
    expect(agentRun.steps.find((step) => step.result === 'rejected')).toMatchObject({
      kind: 'validation',
      source_ids: ['court_ruling:inventado:1-2026'],
    });
    expect(agentRun.status).toBe('completed');
  });

  it('prepares the transfer draft with sourced grounds and records a draft step', async () => {
    const grounds = [
      { statement: 'La norma habilita la solicitud.', source_ids: [ROUTE_BASIS_ID] },
    ];
    const { model, result } = run([
      search,
      deliver('d1', delivery({ draft_grounds: grounds })),
      done,
    ]);
    const { run: agentRun, delivery: delivered, sources } = await result;

    expect(JSON.stringify(model.requests[0]?.messages)).toContain('draft_grounds');
    expect(delivered?.drafts).toHaveLength(1);
    const draft = delivered?.drafts[0];
    expect(draft).toMatchObject({
      id: `${INPUT.report_id}:bbnn_destination_request`,
      kind: 'bbnn_destination_request',
      status: 'draft',
    });
    expect(draft?.body).toContain(`La norma habilita la solicitud. [Fuentes: ${ROUTE_BASIS_ID}]`);
    expect(draft?.source_ids).toContain(ROUTE_BASIS_ID);
    expect(sources.map((source) => source.id)).toContain(ROUTE_BASIS_ID);

    const draftStep = agentRun.steps.find((step) => step.kind === 'draft');
    expect(draftStep).toMatchObject({ result: 'ok', tool: 'entregar_ficha' });
    expect(checkContract('agent-run', agentRun).valid).toBe(true);
    expect(checkContract('report', { ...REPORT_EXAMPLE, drafts: delivered?.drafts })).toEqual({
      valid: true,
      errors: [],
    });
  });

  it('rejects a draft ground that cites an invented source', async () => {
    const invented = delivery({
      draft_grounds: [{ statement: 'Afirmación inventada.', source_ids: ['web:inventada'] }],
    });
    const { model, result } = run([
      search,
      deliver('d1', invented),
      deliver('d2', delivery()),
      done,
    ]);
    const { delivery: delivered } = await result;

    expect(JSON.stringify(lastToolResult(model.requests[2])?.content)).toContain('web:inventada');
    expect(delivered?.drafts[0]?.body).toContain('Sin fundamentos adicionales del agente.');
  });

  it('rejects a review that skips a route step or marks met without evidence', async () => {
    const incomplete = delivery({
      route_review: [{ order: 1, status: 'met', evidence_source_ids: [] }],
    });
    const { model, result } = run([search, deliver('d1', incomplete), done]);
    const { run: agentRun, delivery: delivered } = await result;

    const rejection = JSON.stringify(lastToolResult(model.requests[2])?.content);
    expect(rejection).toContain('1, 2');
    expect(rejection).toContain('sin evidence_source_ids');
    expect(delivered).toBeNull();
    expect(agentRun.status).toBe('failed');
  });
});
