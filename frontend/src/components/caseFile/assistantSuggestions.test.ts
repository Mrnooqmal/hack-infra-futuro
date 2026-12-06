import type { Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { suggestedQuestions } from './AssistantSuggestions';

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

const reportWith = (steps: Step[], coverage: boolean) =>
  ({
    procedure_route: { template_id: 'fiscal_residential', steps },
    coverage: coverage
      ? {
          households: 88,
          covered_households: 68,
          gap_households: 20,
          candidates_without_capacity: 0,
          status: 'partial',
        }
      : null,
    missing_data: [],
  }) as unknown as Report;

describe('suggestedQuestions', () => {
  it('asks about the risk step, the next pending step and the coverage gap', () => {
    const questions = suggestedQuestions(
      reportWith([step(1, 'met'), step(2, 'unknown'), step(5, 'at_risk')], true),
    );
    expect(questions).toEqual([
      '¿Qué me falta?',
      '¿Por qué el paso 5 está en riesgo?',
      '¿Qué documento subo para el paso 2?',
      '¿Cuántos hogares quedan sin solución?',
    ]);
  });

  it('only asks what is missing when every step is met and there is no coverage', () => {
    expect(suggestedQuestions(reportWith([step(1, 'met')], false))).toEqual(['¿Qué me falta?']);
  });
});
