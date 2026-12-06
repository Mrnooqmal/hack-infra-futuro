import {
  buildProcedureRoute,
  procedureSources,
} from '../../../pipeline/src/sources/procedure-templates.ts';
import type { RouteCatalog } from './process-report-job';

export const procedureRouteCatalog: RouteCatalog = {
  build: (templateId) => {
    const route = buildProcedureRoute(templateId);
    return { route, sources: procedureSources(route) };
  },
};
