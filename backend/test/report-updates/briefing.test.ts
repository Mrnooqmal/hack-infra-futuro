import { describe, expect, it } from 'vitest';
import { buildBriefing } from '../../src/services/report-updates/briefing';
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

describe('briefing with expected documents', () => {
  const withOwnershipPending = () => {
    const report = baseReport();
    const route = report.procedure_route;
    if (!route) {
      throw new Error('Report without route');
    }
    const steps = route.steps.map((step) =>
      step.order === 1 ? { ...step, status: 'unknown' as const, status_note: null } : step,
    );
    return { ...report, procedure_route: { ...route, steps } };
  };

  it('names the document to upload for each pending step that has one', () => {
    const pending = baseReport().briefing?.lines.find((line) => line.kind === 'pending');
    expect(pending?.text).toContain(
      'Obtener el certificado de informaciones previas con uso residencial (subir «Certificado de informaciones previas»)',
    );
    expect(pending?.text).toContain('Solicitar la transferencia del terreno fiscal al SERVIU;');
  });

  it('tells which documents to upload as the next action when the step has them', () => {
    const report = withOwnershipPending();
    const next = buildBriefing(report)?.lines.find((line) => line.kind === 'next_action');
    expect(next?.text).toBe(
      'Ahora: confirmar el dominio fiscal del terreno (Bienes Nacionales). Sube «Ficha o calificación del inmueble fiscal de Bienes Nacionales» o «Certificado de dominio vigente».',
    );
    expect(next?.step_orders).toEqual([1]);
    expect(next?.source_ids.length).toBeGreaterThan(0);
  });

  it('falls back to the missing data request when the step has no expected document', () => {
    const next = baseReport().briefing?.lines.find((line) => line.kind === 'next_action');
    expect(next?.text).toContain('Pedir:');
  });
});
