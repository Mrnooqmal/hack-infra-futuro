import type { Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { buildRouteBrief } from './routeBrief';

type Step = NonNullable<Report['procedure_route']>['steps'][number];

const step = (order: number, status: Step['status']): Step => ({
  order,
  title: `Paso ${order}`,
  requirement: 'Requisito',
  responsible: 'SERVIU',
  legal_basis_source_ids: [],
  status,
  evidence_source_ids: [],
});

const reportWith = (steps: Step[] | null, missing: string[] = []) =>
  ({
    procedure_route: steps ? { template_id: 'fiscal_residential', steps } : null,
    missing_data: missing,
  }) as unknown as Report;

describe('buildRouteBrief', () => {
  it('splits done and pending steps and picks the first pending step in order as next', () => {
    const brief = buildRouteBrief(
      reportWith([step(3, 'missing'), step(1, 'met'), step(2, 'unknown'), step(4, 'missing')]),
    );
    expect(brief.done.map((s) => s.order)).toEqual([1]);
    expect(brief.pending.map((s) => s.order)).toEqual([2, 3, 4]);
    expect(brief.next?.order).toBe(2);
  });

  it('has no next step when every step is met', () => {
    const brief = buildRouteBrief(reportWith([step(1, 'met'), step(2, 'met')]));
    expect(brief.next).toBeNull();
    expect(brief.pending).toHaveLength(0);
  });

  it('handles a report without route', () => {
    const brief = buildRouteBrief(reportWith(null, ['Dominio fiscal']));
    expect(brief.done).toHaveLength(0);
    expect(brief.next).toBeNull();
    expect(brief.missingData).toEqual(['Dominio fiscal']);
  });
});
