import type { Evaluation, Land, Settlement } from '@hif/contracts';
import { LAND_RESIDENTIAL_BLOCK } from '../../constants/reports';
import type { ProcedureRoute } from '../case-file-agent/tools/deliver-report';

export type TemplateId = ProcedureRoute['template_id'];

const relocationTemplate = (evaluation: Evaluation, land: Land | null): TemplateId | null => {
  if (!land) {
    return null;
  }
  const candidate = evaluation.candidates.find((item) => item.land_id === land.id);
  if (!candidate) {
    return null;
  }
  return candidate.blocking_issues?.includes(LAND_RESIDENTIAL_BLOCK)
    ? 'fiscal_non_residential'
    : 'fiscal_residential';
};

export const selectTemplate = (
  evaluation: Evaluation,
  settlement: Settlement,
  land: Land | null,
): TemplateId | null => {
  if (evaluation.recommendation === 'stay') {
    return settlement.land_ownership === 'fiscal' ? 'stay_fiscal' : 'stay_unknown_ownership';
  }
  return evaluation.recommendation === 'relocate' ? relocationTemplate(evaluation, land) : null;
};
