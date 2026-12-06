import { describe, expect, it } from 'vitest';
import { createAgentRunRecorder } from '../../src/services/case-file-agent/agent-run-recorder';
import { priceFor, usageDelta } from '../../src/services/case-file-agent/usage-cost';
import { checkContract } from '../../src/schemas/contracts';

const fixedClock = () => new Date('2026-12-05T22:00:00-03:00');

const identity = {
  id: 'run-ficticio-1',
  report_id: 'report-ficticio-1',
  settlement_id: 'cnc2022-5109001',
  land_id: '05109-1502-593',
  model: 'claude-opus-5-5',
  limits: { max_tool_calls: 2, max_cost_usd: 1 },
};

describe('agent run recorder', () => {
  it('produces a contract-valid run with ordered steps', () => {
    const snapshots: number[] = [];
    const recorder = createAgentRunRecorder(identity, {
      now: fixedClock,
      onChange: (run) => snapshots.push(run.steps.length),
    });
    recorder.addStep({
      kind: 'tool_call',
      summary: 'Busca dictámenes sobre destinación de inmuebles fiscales.',
      tool: 'buscar_dictamenes',
      input: { query: 'destinación inmueble fiscal vivienda' },
      source_ids: ['contraloria_dictamen:E000001N26'],
      result: 'ok',
    });
    recorder.addStep({
      kind: 'validation',
      summary: 'Rechaza una cita sin fuente capturada.',
      tool: 'entregar_ficha',
      input: null,
      source_ids: [],
      result: 'rejected',
    });
    const run = recorder.finish('completed');
    expect(run.steps.map((step) => step.order)).toEqual([0, 1]);
    expect(snapshots).toEqual([1, 2, 2]);
    expect(checkContract('agent-run', run)).toEqual({ valid: true, errors: [] });
  });

  it('reports the limit once tool calls or cost reach it', () => {
    const recorder = createAgentRunRecorder(identity, { now: fixedClock });
    recorder.countToolCall();
    expect(recorder.limitReached()).toBe(false);
    recorder.addUsage({ input_tokens: 0, output_tokens: 0, cost_usd: 1 });
    expect(recorder.limitReached()).toBe(true);
  });

  it('prices cached and uncached tokens separately', () => {
    const delta = usageDelta(
      {
        input_tokens: 1_000_000,
        output_tokens: 100_000,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 1_000_000,
      },
      priceFor('claude-opus-5-5'),
    );
    expect(delta).toEqual({ input_tokens: 2_000_000, output_tokens: 100_000, cost_usd: 6.2 });
  });
});
