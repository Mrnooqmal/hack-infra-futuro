import type { Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { checkContract } from '../../src/schemas/contracts';
import { refreshReport } from '../../src/services/report-updates/finalize-report';
import { unresolvedSourceIds } from '../../src/services/report-worker/report-assembler';
import {
  baseReport,
  CIP_STEP,
  knownSources,
  LATER,
  OWNERSHIP_STEP,
  PERMIT_STEP,
  reviewed,
  SETTLEMENT_ID,
  stepById,
} from './fixtures';

type Reviewed = ReturnType<typeof reviewed>;

const sourceOf = (documentId: string) => `uploaded_document:${SETTLEMENT_ID}-${documentId}`;

const refresh = (documents: Reviewed[], retired: string[] = [], report = baseReport()) =>
  refreshReport({
    report,
    documents,
    retiredSourceIds: retired.map(sourceOf),
    knownSources: knownSources(),
    now: LATER,
  });

const sourceIds = (report: Report) => report.sources.map((source) => source.id);

describe('retiring the document that fixed a step', () => {
  it('restores the step to the state it had before the document', () => {
    const before = stepById(baseReport(), CIP_STEP);
    const applied = refresh([reviewed('cip-1', 'meets', [CIP_STEP])]);
    expect(stepById(applied.report, CIP_STEP).status_note?.previous_status).toBe(before.status);
    const removed = refresh([], ['cip-1'], applied.report);
    const step = stepById(removed.report, CIP_STEP);
    expect(step.status).toBe(before.status);
    expect(step.status_note ?? null).toBeNull();
    expect(step.evidence_source_ids).not.toContain(sourceOf('cip-1'));
    expect(removed.changes).toEqual([
      expect.objectContaining({
        stepId: CIP_STEP,
        from: 'met',
        to: before.status,
        documentId: 'cip-1',
      }),
    ]);
    expect(removed.report.revision).toBe(3);
    expect(checkContract('report', removed.report).valid).toBe(true);
    expect(unresolvedSourceIds(removed.report)).toEqual([]);
  });

  it('prunes the retired source and drops it from the briefing', () => {
    const applied = refresh([reviewed('cip-1', 'meets', [CIP_STEP])]);
    expect(sourceIds(applied.report)).toContain(sourceOf('cip-1'));
    const removed = refresh([], ['cip-1'], applied.report);
    expect(sourceIds(removed.report)).not.toContain(sourceOf('cip-1'));
    const cited = JSON.stringify(removed.report.briefing);
    expect(cited).not.toContain(sourceOf('cip-1'));
  });

  it('keeps a retired source that the agent content still cites', () => {
    const applied = refresh([reviewed('cip-1', 'meets', [CIP_STEP])]);
    const cited: Report = {
      ...applied.report,
      summary: {
        ...applied.report.summary,
        source_ids: [...applied.report.summary.source_ids, sourceOf('cip-1')],
      },
    };
    const removed = refresh([], ['cip-1'], cited);
    expect(sourceIds(removed.report)).toContain(sourceOf('cip-1'));
    expect(unresolvedSourceIds(removed.report)).toEqual([]);
  });

  it('is idempotent once restored', () => {
    const applied = refresh([reviewed('cip-1', 'meets', [CIP_STEP])]);
    const removed = refresh([], ['cip-1'], applied.report);
    const again = refresh([], ['cip-1'], removed.report);
    expect(again.changes).toEqual([]);
    expect(again.report).toBe(removed.report);
  });

  it('restores a legacy step without previous_status to unknown', () => {
    const applied = refresh([reviewed('cip-1', 'meets', [CIP_STEP])]);
    const legacy: Report = {
      ...applied.report,
      procedure_route: applied.report.procedure_route && {
        ...applied.report.procedure_route,
        steps: applied.report.procedure_route.steps.map((step) => {
          if (step.step_id !== CIP_STEP || !step.status_note) {
            return step;
          }
          const note: Record<string, unknown> = { ...step.status_note };
          delete note.previous_status;
          return { ...step, status_note: note as typeof step.status_note };
        }),
      },
    };
    const removed = refresh([], ['cip-1'], legacy);
    expect(stepById(removed.report, CIP_STEP).status).toBe('unknown');
  });

  it('keeps a legacy step without previous_status as it is while its document is still current', () => {
    const applied = refresh([reviewed('dominio', 'meets_with_observations', [OWNERSHIP_STEP])]);
    const legacy: Report = {
      ...applied.report,
      procedure_route: applied.report.procedure_route && {
        ...applied.report.procedure_route,
        steps: applied.report.procedure_route.steps.map((step) => {
          if (step.step_id !== OWNERSHIP_STEP || !step.status_note) {
            return step;
          }
          const note: Record<string, unknown> = { ...step.status_note };
          delete note.previous_status;
          return { ...step, status_note: note as typeof step.status_note };
        }),
      },
    };
    const again = refresh(
      [reviewed('dominio', 'meets_with_observations', [OWNERSHIP_STEP])],
      [],
      legacy,
    );
    expect(again.changes).toEqual([]);
    expect(stepById(again.report, OWNERSHIP_STEP).status).toBe('met');
  });

  it('restores a met step to met when the agent had already marked it met', () => {
    const applied = refresh([reviewed('dominio', 'meets_with_observations', [OWNERSHIP_STEP])]);
    expect(stepById(applied.report, OWNERSHIP_STEP).status_note?.previous_status).toBe('met');
    const removed = refresh([], ['dominio'], applied.report);
    expect(stepById(removed.report, OWNERSHIP_STEP).status).toBe('met');
    expect(stepById(removed.report, OWNERSHIP_STEP).status_note ?? null).toBeNull();
  });
});

describe('replacing a document with a new version', () => {
  it('lets the new verdict decide against the original base, not against the old one', () => {
    const base = stepById(baseReport(), CIP_STEP).status;
    const first = refresh([reviewed('cip-1', 'meets', [CIP_STEP])]);
    expect(stepById(first.report, CIP_STEP).status).toBe('met');
    const second = refresh(
      [reviewed('cip-2', 'does_not_meet', [CIP_STEP])],
      ['cip-1'],
      first.report,
    );
    const step = stepById(second.report, CIP_STEP);
    expect(step.status).toBe('missing');
    expect(step.status_note).toMatchObject({ document_id: 'cip-2', previous_status: base });
    expect(step.evidence_source_ids).toContain(sourceOf('cip-2'));
    expect(step.evidence_source_ids).not.toContain(sourceOf('cip-1'));
    expect(sourceIds(second.report)).not.toContain(sourceOf('cip-1'));
    expect(unresolvedSourceIds(second.report)).toEqual([]);
    expect(checkContract('report', second.report).valid).toBe(true);
  });

  it('does not depend on how many times or in which order the update runs', () => {
    const v2 = [reviewed('cip-2', 'meets_with_observations', [CIP_STEP])];
    const direct = refresh(v2, ['cip-1']);
    const viaFirst = refresh(
      v2,
      ['cip-1'],
      refresh([reviewed('cip-1', 'meets', [CIP_STEP])]).report,
    );
    const repeated = refresh(v2, ['cip-1'], viaFirst.report);
    expect(stepById(viaFirst.report, CIP_STEP).status).toBe(
      stepById(direct.report, CIP_STEP).status,
    );
    expect(stepById(viaFirst.report, CIP_STEP).status_note?.text).toBe(
      stepById(direct.report, CIP_STEP).status_note?.text,
    );
    expect(repeated.changes).toEqual([]);
    expect(repeated.report).toBe(viaFirst.report);
  });
});

describe('steps fixed by the risk rule', () => {
  it('keeps the risk state and note while a document is applied and after it is retired', () => {
    const risk = stepById(baseReport(), PERMIT_STEP);
    const applied = refresh([reviewed('permiso', 'meets', [PERMIT_STEP])]);
    expect(stepById(applied.report, PERMIT_STEP).status_note).toMatchObject({
      origin: 'risk_rule',
      document_id: 'permiso',
      previous_status: 'at_risk',
    });
    const removed = refresh([], ['permiso'], applied.report);
    const step = stepById(removed.report, PERMIT_STEP);
    expect(step.status).toBe('at_risk');
    expect(step.status_note).toMatchObject({
      origin: 'risk_rule',
      document_id: null,
      text: risk.status_note?.text,
    });
    expect(step.status_note?.source_ids).not.toContain(sourceOf('permiso'));
    expect(step.status_note?.source_ids.length).toBeGreaterThan(0);
    expect(checkContract('report', removed.report).valid).toBe(true);
  });
});

describe('steps confirmed by a person', () => {
  it('are never touched by a retirement or a new verdict', () => {
    const base = baseReport();
    const route = base.procedure_route;
    if (!route) {
      throw new Error('base report without route');
    }
    const confirmed: Report = {
      ...base,
      procedure_route: {
        ...route,
        steps: route.steps.map((step) =>
          step.step_id === CIP_STEP
            ? {
                ...step,
                status: 'met' as const,
                evidence_source_ids: [...step.evidence_source_ids, sourceOf('cip-1')],
                status_note: {
                  text: 'Confirmado por una persona.',
                  source_ids: ['manual:step-confirmation:1'],
                  origin: 'person' as const,
                  document_id: null,
                  updated_at: LATER.toISOString(),
                },
              }
            : step,
        ),
      },
    };
    const retired = refresh([], ['cip-1'], confirmed);
    expect(stepById(retired.report, CIP_STEP)).toEqual(stepById(confirmed, CIP_STEP));
    const verdict = refresh([reviewed('cip-2', 'does_not_meet', [CIP_STEP])], [], confirmed);
    expect(stepById(verdict.report, CIP_STEP)).toEqual(stepById(confirmed, CIP_STEP));
  });
});
