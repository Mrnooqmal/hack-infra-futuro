import { describe, expect, it } from 'vitest';
import { refreshReport } from '../../src/services/report-updates/finalize-report';
import { baseReport, CIP_STEP, knownSources, LATER, reviewed } from './fixtures';

describe('briefing', () => {
  it('opens with coverage from the rules engine, then state and the next action', () => {
    const briefing = baseReport().briefing;
    expect(briefing?.lines.map((line) => line.kind)).toEqual([
      'coverage',
      'ready',
      'observation',
      'pending',
      'next_action',
    ]);
    expect(briefing?.lines[0]?.text).toBe(
      'El terreno cubre 68 de 88 hogares; 20 quedan sin solución.',
    );
    expect(briefing?.lines[0]?.source_ids[0]).toMatch(/^rules_engine:/);
    expect(briefing?.progress).toEqual({ met: 1, at_risk: 1, missing: 0, unknown: 3, total: 5 });
  });

  it('cites at least one source on every line', () => {
    baseReport().briefing?.lines.forEach((line) =>
      expect(line.source_ids.length).toBeGreaterThan(0),
    );
  });

  it('moves forward when a document closes a step', () => {
    const { report } = refreshReport({
      report: baseReport(),
      documents: [reviewed('cip-1', 'meets', [CIP_STEP])],
      knownSources: knownSources(),
      now: LATER,
    });
    expect(report.briefing?.progress.met).toBe(2);
    expect(report.updated_at).toBe(LATER.toISOString());
    expect(report.generated_at).toBe(baseReport().generated_at);
  });
});
