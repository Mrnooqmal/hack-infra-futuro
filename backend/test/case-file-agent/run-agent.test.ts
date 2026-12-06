import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { runCaseFileAgent, type CaseFileDeps } from '../../src/services/case-file-agent/run-agent';
import type { LegalResearchPort } from '../../src/services/case-file-agent/legal-research-port';
import { checkContract } from '../../src/schemas/contracts';
import { fakeLegalResearch } from './fixtures/fake-legal-research';
import {
  FICTIONAL_ROUTE,
  FICTIONAL_ROUTE_SOURCES,
  ROUTE_BASIS_ID,
} from './fixtures/fictional-route';
import { scriptedModel, toolUse, type ScriptedTurn } from './fixtures/scripted-model';

const SYSTEM_PROMPT = readFileSync(
  resolve(import.meta.dirname, '../../prompts/case-file-agent/system.md'),
  'utf-8',
);

const INPUT = {
  run_id: 'run-ficticio-1',
  report_id: 'report-ficticio-1',
  settlement_id: 'cnc2022-5109001',
  land_id: '05109-1502-593',
  case_context: { commune_code: '05109' },
  route: FICTIONAL_ROUTE,
  known_sources: FICTIONAL_ROUTE_SOURCES,
  available_norms: [{ norm_id: '9999999', title: 'Norma ficticia' }],
  available_documents: [{ slug: 'ordenanza-ficticia', title: 'Ordenanza ficticia' }],
};

const CONFIG = {
  reportModel: 'claude-opus-5-5',
  effort: 'medium' as const,
  maxToolCalls: 10,
  maxCostUsd: 1,
  maxTokens: 16_000,
};

const run = (turns: ScriptedTurn[], overrides: Partial<CaseFileDeps> = {}) => {
  const model = scriptedModel(turns);
  const deps: CaseFileDeps = {
    client: model.client,
    config: CONFIG,
    systemPrompt: SYSTEM_PROMPT,
    port: fakeLegalResearch(),
    now: () => new Date('2026-12-05T22:00:00-03:00'),
    ...overrides,
  };
  return { model, result: runCaseFileAgent(INPUT, deps) };
};

const toolResults = (request?: { messages: Array<{ role: string; content: unknown }> }) =>
  (request?.messages.at(-1)?.content ?? []) as Array<{
    type: string;
    is_error?: boolean;
    content: unknown;
  }>;

const resultText = (content: unknown): string =>
  typeof content === 'string' ? content : JSON.stringify(content);

const researchTurns: ScriptedTurn[] = [
  {
    content: [
      { type: 'text', text: 'Reviso destinación del terreno fiscal y causas en la zona.' },
      toolUse('t1', 'buscar_dictamenes', { consulta: 'destinación inmueble fiscal vivienda' }),
      toolUse('t2', 'buscar_fallos', { consulta: 'desalojo campamento Viña del Mar' }),
    ],
    stop_reason: 'tool_use',
  },
  {
    content: [
      toolUse('t3', 'leer_articulo', { id_norma: '13560', articulo: '55' }),
      toolUse('t4', 'leer_documento', { slug: 'ordenanza-prc-vina', consulta: 'densidad' }),
    ],
    stop_reason: 'tool_use',
  },
  { content: [{ type: 'text', text: 'Listo.' }], stop_reason: 'end_turn' },
];

describe('case file agent runner', () => {
  it('records every step and captures citable sources from the tools', async () => {
    const { model, result } = run(researchTurns);
    const { run: agentRun, sources } = await result;

    expect(checkContract('agent-run', agentRun)).toEqual({ valid: true, errors: [] });
    expect(agentRun.usage.tool_calls).toBe(4);
    expect(agentRun.steps.map((step) => [step.kind, step.tool, step.result])).toEqual([
      ['plan', null, 'ok'],
      ['tool_call', 'buscar_dictamenes', 'ok'],
      ['tool_call', 'buscar_fallos', 'ok'],
      ['tool_call', 'leer_articulo', 'ok'],
      ['read_document', 'leer_documento', 'ok'],
      ['plan', null, 'ok'],
      ['validation', null, 'error'],
    ]);
    expect(sources.map((source) => source.id)).toEqual([
      ROUTE_BASIS_ID,
      'contraloria_dictamen:E000001N26',
      'court_ruling:corte-de-apelaciones-de-valparaiso:1234-2025',
      'ley_chile:13560:art55',
      'uploaded_document:ordenanza-prc-vina',
    ]);
    sources.forEach((source) => expect(checkContract('source', source).valid).toBe(true));
    expect(model.requests).toHaveLength(3);
  });

  it('sends model settings from config and keeps no server-side thread', async () => {
    const { model, result } = run(researchTurns);
    await result;
    expect(model.requests[0]).toMatchObject({
      model: CONFIG.reportModel,
      max_tokens: CONFIG.maxTokens,
      thinking: { type: 'adaptive' },
      output_config: { effort: CONFIG.effort },
      cache_control: { type: 'ephemeral' },
    });
    expect(model.requests[0]).not.toHaveProperty('thread');
    expect(model.requests[2]?.messages).toHaveLength(5);
  });

  it('keeps external content from closing its own tag', async () => {
    const { model, result } = run(researchTurns);
    await result;
    const rulingResult = resultText(toolResults(model.requests[1])[1]?.content);
    expect(rulingResult.match(/<\/contenido_externo>/g)).toHaveLength(1);
    expect(rulingResult).toContain('[etiqueta removida]');
  });

  it('sends a failing tool back as is_error and keeps going', async () => {
    const failing: Partial<LegalResearchPort> = {
      searchDictamenes: async () => {
        throw new Error('timeout');
      },
    };
    const { model, result } = run(
      [
        {
          content: [toolUse('t1', 'buscar_dictamenes', { consulta: 'x' })],
          stop_reason: 'tool_use',
        },
        { content: [{ type: 'text', text: 'Sigo sin dictámenes.' }], stop_reason: 'end_turn' },
      ],
      { port: fakeLegalResearch(failing) },
    );
    const { run: agentRun } = await result;
    expect(toolResults(model.requests[1])[0]?.is_error).toBe(true);
    expect(agentRun.steps[0]).toMatchObject({ tool: 'buscar_dictamenes', result: 'error' });
    expect(checkContract('agent-run', agentRun).valid).toBe(true);
  });

  it('does not run tools from a reply cut by max_tokens', async () => {
    const searchDictamenes = vi.fn(fakeLegalResearch().searchDictamenes);
    const { result } = run(
      [
        {
          content: [toolUse('t1', 'buscar_dictamenes', { consulta: 'x' })],
          stop_reason: 'max_tokens',
        },
      ],
      { port: fakeLegalResearch({ searchDictamenes }) },
    );
    const { run: agentRun } = await result;
    expect(searchDictamenes).not.toHaveBeenCalled();
    expect(agentRun.status).toBe('failed');
    expect(agentRun.steps.at(-1)?.summary).toContain('máximo de tokens');
  });

  it('stops on a refusal and records its category', async () => {
    const { result } = run([
      {
        content: [],
        stop_reason: 'refusal',
        stop_details: { type: 'refusal', category: 'general_harms', explanation: null },
      },
    ]);
    const { run: agentRun } = await result;
    expect(agentRun.status).toBe('failed');
    expect(agentRun.steps.at(-1)?.summary).toContain('general_harms');
  });

  it('refuses research past the budget, asks for delivery and stops by limit', async () => {
    const searchRulings = vi.fn(fakeLegalResearch().searchRulings);
    const { model, result } = run(
      [
        {
          content: [toolUse('t1', 'buscar_dictamenes', { consulta: 'x' })],
          stop_reason: 'tool_use',
        },
        { content: [toolUse('t2', 'buscar_fallos', { consulta: 'y' })], stop_reason: 'tool_use' },
        { content: [{ type: 'text', text: 'Sin entrega.' }], stop_reason: 'end_turn' },
      ],
      {
        config: { ...CONFIG, maxToolCalls: 1 },
        port: fakeLegalResearch({ searchRulings }),
      },
    );
    const { run: agentRun } = await result;
    expect(agentRun.status).toBe('stopped_by_limit');
    expect(agentRun.usage.tool_calls).toBe(1);
    expect(searchRulings).not.toHaveBeenCalled();
    const [refusal] = toolResults(model.requests[2]);
    expect(refusal?.is_error).toBe(true);
    expect(resultText(refusal?.content)).toContain('entregar_ficha');
    expect(checkContract('agent-run', agentRun).valid).toBe(true);
  });

  it('cites one document excerpt that holds every passage the model saw', async () => {
    const readDocument = async (slug: string, query: string) => [
      { slug, title: 'Ordenanza ficticia', location: `p. 1 ${query}`, text: `Pasaje A ${query}.` },
      { slug, title: 'Ordenanza ficticia', location: `p. 2 ${query}`, text: `Pasaje B ${query}.` },
    ];
    const { model, result } = run(
      [
        {
          content: [
            toolUse('t1', 'leer_documento', { slug: 'ordenanza-ficticia', consulta: 'uno' }),
          ],
          stop_reason: 'tool_use',
        },
        {
          content: [
            toolUse('t2', 'leer_documento', { slug: 'ordenanza-ficticia', consulta: 'dos' }),
          ],
          stop_reason: 'tool_use',
        },
        { content: [{ type: 'text', text: 'Listo.' }], stop_reason: 'end_turn' },
      ],
      { port: fakeLegalResearch({ readDocument }) },
    );
    const { sources } = await result;
    const documents = sources.filter((source) => source.type === 'uploaded_document');
    expect(documents).toHaveLength(1);
    const excerpt = documents[0]?.excerpt ?? '';
    ['Pasaje A uno', 'Pasaje B uno', 'Pasaje A dos', 'Pasaje B dos'].forEach((text) =>
      expect(excerpt).toContain(text),
    );
    const secondResult = resultText(toolResults(model.requests[2])[0]?.content);
    expect(secondResult).toContain('Pasaje A dos');
    expect(secondResult).toContain('Pasaje B dos');
    expect(secondResult).not.toContain('Pasaje A uno');
  });

  it('lets a run that used every tool call finish its last turn', async () => {
    const { result } = run(
      [
        {
          content: [toolUse('t1', 'buscar_dictamenes', { consulta: 'x' })],
          stop_reason: 'tool_use',
        },
        { content: [{ type: 'text', text: 'Listo.' }], stop_reason: 'end_turn' },
      ],
      { config: { ...CONFIG, maxToolCalls: 1 } },
    );
    const { run: agentRun } = await result;
    expect(agentRun.status).not.toBe('stopped_by_limit');
    expect(agentRun.steps.at(-1)?.summary).toBe('El agente terminó sin entregar la ficha.');
  });

  it('offers leer_documento only when the port can read documents', async () => {
    const withoutDocuments = { ...fakeLegalResearch(), readDocument: undefined };
    const { model, result } = run(
      [{ content: [{ type: 'text', text: 'Listo.' }], stop_reason: 'end_turn' }],
      {
        port: withoutDocuments,
      },
    );
    await result;
    const names = (model.requests[0] as unknown as { tools: Array<{ name: string }> }).tools.map(
      (tool) => tool.name,
    );
    expect(names).not.toContain('leer_documento');
    expect(names).toContain('entregar_ficha');
  });

  it('returns a source for every id the steps reference', async () => {
    const { result } = run(researchTurns);
    const { run: agentRun, sources } = await result;
    const stored = new Set(sources.map((source) => source.id));
    const referenced = agentRun.steps.flatMap((step) => step.source_ids);
    expect(referenced.length).toBeGreaterThan(0);
    expect(referenced.filter((id) => !stored.has(id))).toEqual([]);
  });

  it('marks the run failed when the model API cannot be reached', async () => {
    const { result } = run([]);
    const { run: agentRun } = await result;
    expect(agentRun.status).toBe('failed');
    expect(agentRun.steps.at(-1)?.summary).toContain('modelo de lenguaje');
    expect(checkContract('agent-run', agentRun).valid).toBe(true);
  });

  it('stops by limit when the cost cap is reached', async () => {
    const { result } = run(
      [
        {
          content: [toolUse('t1', 'buscar_dictamenes', { consulta: 'x' })],
          stop_reason: 'tool_use',
          usage: { input_tokens: 300_000, output_tokens: 0 },
        },
      ],
      { config: { ...CONFIG, maxCostUsd: 1 } },
    );
    const { run: agentRun } = await result;
    expect(agentRun.status).toBe('stopped_by_limit');
    expect(agentRun.usage.cost_usd).toBeCloseTo(1.2);
    expect(agentRun.usage.tool_calls).toBe(0);
  });
});
