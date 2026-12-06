import type { Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { citedSources } from '../../src/services/case-assistant/cited-sources';

const source = (id: string) => ({
  id,
  type: 'manual',
  title: id,
  retrieved_at: '2026-12-06T12:00:00.000Z',
});

const report = {
  sources: ['norma:pendiente', 'norma:riesgo', 'motor:cobertura', 'norma:paso3', 'doc:cip'].map(
    source,
  ),
  briefing: {
    progress: { met: 2, at_risk: 1, missing: 0, unknown: 2, total: 5 },
    lines: [
      {
        kind: 'coverage',
        text: 'Cubre 68 de 88.',
        source_ids: ['motor:cobertura'],
        step_orders: [],
      },
      { kind: 'observation', text: 'Riesgo.', source_ids: ['norma:riesgo'], step_orders: [5] },
      { kind: 'pending', text: 'Faltan 2.', source_ids: ['norma:pendiente'], step_orders: [2, 4] },
    ],
  },
  procedure_route: {
    template_id: 'fiscal_residential',
    steps: [
      {
        order: 3,
        title: 'CIP',
        requirement: 'CIP',
        responsible: 'DOM',
        legal_basis_source_ids: ['norma:paso3'],
        status: 'met',
        evidence_source_ids: ['doc:cip'],
      },
    ],
  },
} as unknown as Report;

describe('citedSources', () => {
  it('keeps the real source ids the model cites', () => {
    expect(citedSources(['doc:cip', 'inventada'], report)).toEqual(['doc:cip']);
  });

  it('resolves briefing sections the model names instead of their sources', () => {
    expect(
      citedSources(
        ['briefing_pending_text', 'briefing:observation', 'coverage:gap_households'],
        report,
      ),
    ).toEqual(['norma:pendiente', 'norma:riesgo', 'motor:cobertura']);
  });

  it('resolves a reference to a step to the sources of that step', () => {
    expect(citedSources(['step_3'], report)).toEqual(['norma:paso3', 'doc:cip']);
  });

  it('drops references that match nothing in the report', () => {
    expect(citedSources(['steps', 'paso 9'], report)).toEqual([]);
  });
});
