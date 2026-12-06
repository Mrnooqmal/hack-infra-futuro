import type { Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { runCaseFileAgent } from '../../src/services/case-file-agent/run-agent';
import { fakeLegalResearch, FICTIONAL_NOTICE } from './fixtures/fake-legal-research';
import {
  FICTIONAL_ROUTE,
  FICTIONAL_ROUTE_SOURCES,
  ROUTE_BASIS_ID,
} from './fixtures/fictional-route';
import { scriptedModel, toolUse, type ScriptedTurn } from './fixtures/scripted-model';

const RISK_ID = 'web:riesgo-ficticio';
const LOCKED_ORDER = 2;

const RISK_SOURCE: Source = {
  id: RISK_ID,
  type: 'web',
  title: 'Capa de riesgo ficticia',
  url: null,
  reference: null,
  excerpt: `${FICTIONAL_NOTICE} Riesgo medio de remoción en masa en el terreno.`,
  data_date: null,
  retrieved_at: '2026-12-05T22:00:00-03:00',
};

const INPUT = {
  run_id: 'run-ficticio-riesgo',
  report_id: 'report-ficticio-riesgo',
  settlement_id: 'cnc2022-5109001',
  land_id: '05109-1502-593',
  case_context: { commune_code: '05109' },
  route: {
    ...FICTIONAL_ROUTE,
    steps: FICTIONAL_ROUTE.steps.map((step) =>
      step.order === LOCKED_ORDER
        ? { ...step, status: 'at_risk' as const, evidence_source_ids: [RISK_ID] }
        : step,
    ),
  },
  locked_step_orders: [LOCKED_ORDER],
  known_sources: [...FICTIONAL_ROUTE_SOURCES, RISK_SOURCE],
  available_norms: [],
  available_documents: [],
};

const turns = (lockedReview: Record<string, unknown>): ScriptedTurn[] => [
  {
    content: [
      toolUse('t1', 'entregar_ficha', {
        summary: { text: 'El terreno es fiscal.', source_ids: [ROUTE_BASIS_ID] },
        legal_layer: [],
        route_review: [
          { order: 1, status: 'met', evidence_source_ids: [ROUTE_BASIS_ID] },
          { order: LOCKED_ORDER, ...lockedReview },
        ],
        missing_data: [],
      }),
    ],
    stop_reason: 'tool_use',
  },
  { content: [{ type: 'text', text: 'Entregada.' }], stop_reason: 'end_turn' },
];

const run = async (lockedReview: Record<string, unknown>) => {
  const model = scriptedModel(turns(lockedReview));
  const result = await runCaseFileAgent(INPUT, {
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

const lockedStep = (result: Awaited<ReturnType<typeof run>>['result']) =>
  result.delivery?.procedure_route?.steps.find((step) => step.order === LOCKED_ORDER);

describe('step locked by the risk rule', () => {
  it('shows the model the status fixed by the system', async () => {
    const { model } = await run({ status: 'at_risk', evidence_source_ids: [RISK_ID] });
    const firstMessage = JSON.stringify(model.requests[0]?.messages[0]);
    expect(firstMessage).toContain('system_status');
    expect(firstMessage).toContain(RISK_ID);
  });

  it('keeps at_risk and its risk source when the model says unknown', async () => {
    const { result } = await run({ status: 'unknown', evidence_source_ids: [] });
    expect(result.run.status).toBe('completed');
    expect(lockedStep(result)).toMatchObject({
      status: 'at_risk',
      evidence_source_ids: [RISK_ID],
    });
    expect(result.sources.map((source) => source.id)).toContain(RISK_ID);
  });

  it('adds the evidence the model cites to the locked step', async () => {
    const { result } = await run({ status: 'met', evidence_source_ids: [ROUTE_BASIS_ID] });
    expect(lockedStep(result)).toMatchObject({
      status: 'at_risk',
      evidence_source_ids: [RISK_ID, ROUTE_BASIS_ID],
    });
  });
});
