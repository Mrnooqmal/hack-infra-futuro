import { describe, expect, it } from 'vitest';
import { annotateRoute } from '../../src/services/report-updates/route-annotations';
import { NOW, publishedReport } from './fixtures';

const PERMIT_ORDER = 5;

const atRiskRoute = () => {
  const route = publishedReport().procedure_route;
  if (!route) {
    throw new Error('Report without route');
  }
  return {
    ...route,
    steps: route.steps.map((step) =>
      step.order === PERMIT_ORDER
        ? { ...step, status: 'at_risk' as const, status_note: null }
        : { ...step, status_note: null },
    ),
  };
};

describe('route annotations', () => {
  it('writes no risk note when the risk rule has no evidence to cite', () => {
    const route = annotateRoute({
      route: atRiskRoute(),
      stepKeys: [],
      riskLocks: [{ order: PERMIT_ORDER, sourceIds: [] }],
      now: NOW,
    });
    expect(route?.steps.find((step) => step.order === PERMIT_ORDER)?.status_note).toBeNull();
  });

  it('cites every risk source in the note when there is evidence', () => {
    const sourceIds = ['web:sernageomin-remociones-2005'];
    const route = annotateRoute({
      route: atRiskRoute(),
      stepKeys: [],
      riskLocks: [{ order: PERMIT_ORDER, sourceIds }],
      now: NOW,
    });
    expect(route?.steps.find((step) => step.order === PERMIT_ORDER)?.status_note).toMatchObject({
      origin: 'risk_rule',
      source_ids: sourceIds,
    });
  });
});
