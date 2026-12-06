import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReportWorkerHandler } from '../../src/handlers/report-worker-handler';
import { checkContract } from '../../src/schemas/contracts';
import { runCaseFileAgent } from '../../src/services/case-file-agent/run-agent';
import { procedureRouteCatalog } from '../../src/services/report-worker/route-catalog';
import { fakeLegalResearch } from '../case-file-agent/fixtures/fake-legal-research';
import {
  scriptedModel,
  toolUse,
  type ScriptedTurn,
} from '../case-file-agent/fixtures/scripted-model';
import { fictionalCase } from './fixtures/case-data';
import { sqsEvent } from './fixtures/events';
import { buildWorker, pendingJob, REPORT_ID, RUN_ID, WORKER_NOW } from './fixtures/worker';

const SYSTEM_PROMPT = readFileSync(
  resolve(import.meta.dirname, '../../prompts/case-file-agent/system.md'),
  'utf-8',
);

const AGENT_CONFIG = {
  reportModel: 'claude-opus-5-5',
  effort: 'medium' as const,
  maxToolCalls: 8,
  maxCostUsd: 1.5,
  maxTokens: 16_000,
};

const plannedRoute = () => procedureRouteCatalog.build('fiscal_residential', []);

const scriptedTurns = (): ScriptedTurn[] => {
  const { route, sources } = plannedRoute();
  const basis = sources[0]?.id as string;
  return [
    {
      content: [
        { type: 'text', text: 'Reviso la destinación del terreno fiscal.' },
        toolUse('t1', 'buscar_dictamenes', { consulta: 'destinación inmueble fiscal vivienda' }),
      ],
      stop_reason: 'tool_use',
    },
    {
      content: [
        toolUse('t2', 'entregar_ficha', {
          summary: { text: 'El terreno requiere trámites de destinación.', source_ids: [basis] },
          legal_layer: [
            {
              kind: 'norm',
              statement: 'La transferencia la solicita el Ministerio.',
              source_ids: [basis],
            },
          ],
          route_review: route.steps.map((step) => ({
            order: step.order,
            status: 'unknown',
            evidence_source_ids: [],
          })),
          missing_data: ['Texto de Bienes Nacionales sin cargar.'],
        }),
      ],
      stop_reason: 'tool_use',
    },
  ];
};

describe('report worker end to end with a simulated agent', () => {
  it('saves the agent run on every change and stores a valid report', async () => {
    const model = scriptedModel(scriptedTurns());
    const worker = buildWorker({
      runAgent: (input, onRunChange) =>
        runCaseFileAgent(input, {
          client: model.client,
          config: AGENT_CONFIG,
          systemPrompt: SYSTEM_PROMPT,
          port: fakeLegalResearch(),
          now: () => WORKER_NOW,
          onRunChange,
        }),
    });
    await worker.jobs.create(pendingJob());
    const handler = createReportWorkerHandler(worker.deps, worker.deps.logger, {
      busyMaxReceives: 3,
    });

    const result = await handler(sqsEvent(JSON.stringify({ report_id: REPORT_ID })), () => 60_000);

    expect(result).toEqual({ batchItemFailures: [] });
    const writes = worker.artifacts.runWrites;
    expect(writes.length).toBeGreaterThan(3);
    expect(writes[0]).toMatchObject({ id: RUN_ID, status: 'running' });
    expect(writes[0]?.steps).toHaveLength(1);
    writes.slice(1).forEach((write, index) => {
      expect(write.steps.length).toBeGreaterThanOrEqual(writes[index]?.steps.length ?? 0);
    });
    expect(writes.some((write) => write.status === 'running' && write.steps.length > 1)).toBe(true);
    expect(writes.at(-1)).toMatchObject({ status: 'completed' });
    expect(worker.artifacts.runs.get(RUN_ID)).toEqual(writes.at(-1));
    writes.forEach((write) => expect(checkContract('agent-run', write).valid).toBe(true));

    const job = worker.jobs.items.get(REPORT_ID);
    expect(job).toMatchObject({ status: 'done', agent_run_id: RUN_ID });
    const report = worker.artifacts.reports.get(REPORT_ID);
    expect(checkContract('report', report)).toEqual({ valid: true, errors: [] });
    expect(report?.summary.text).toBe('El terreno requiere trámites de destinación.');
    expect(report?.agent_run_id).toBe(RUN_ID);
    expect(report?.recommendation).toBe('relocate');
    expect(report?.criteria).toEqual(fictionalCase().evaluation.criteria);
    expect(report?.rules_version).toBe(fictionalCase().evaluation.rules_version);
    expect(report?.procedure_route?.template_id).toBe('fiscal_residential');
  });
});
