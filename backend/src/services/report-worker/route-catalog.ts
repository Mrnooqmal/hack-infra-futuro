import {
  applyRiskRule,
  buildProcedureRoute,
  procedureSources,
} from '../../../pipeline/src/sources/procedure-templates.ts';
import type { RouteCatalog } from './process-report-job';

export const procedureRouteCatalog: RouteCatalog = {
  build: (templateId, risks) => {
    const { route, lockedStepOrders } = applyRiskRule(buildProcedureRoute(templateId), risks);
    return { route, lockedStepOrders, sources: procedureSources(route) };
  },
};
