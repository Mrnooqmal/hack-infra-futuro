import type { Land, Settlement } from '@hif/contracts';
import { BLOCKING_ISSUE_ORDER } from '../constants/engine.ts';
import type { BlockingIssue, Rules } from '../types/engine.ts';

export interface ConstraintSubject {
  risks: Settlement['risks'];
  prc_zone?: { residential_allowed: boolean | null } | null;
  vacant?: Land['vacant'];
}

const hasBlockingRisk = (subject: ConstraintSubject, rules: Rules): boolean =>
  subject.risks.some(
    (risk) =>
      rules.risk_rules.blocking_types.includes(risk.type) &&
      rules.candidate_filters.exclude_risk_levels.includes(risk.level),
  );

const CHECKS: Record<BlockingIssue, (subject: ConstraintSubject, rules: Rules) => boolean> = {
  risk_high: hasBlockingRisk,
  residential_not_allowed: (subject) => subject.prc_zone?.residential_allowed === false,
  not_vacant: (subject) => subject.vacant?.value === false,
};

export const candidateConstraints = (rules: Rules): BlockingIssue[] => {
  const filters = rules.candidate_filters;
  const enabled: Record<BlockingIssue, boolean> = {
    risk_high: filters.exclude_risk_levels.length > 0,
    residential_not_allowed: filters.require_residential_allowed,
    not_vacant: filters.require_vacant,
  };
  return BLOCKING_ISSUE_ORDER.filter((issue) => enabled[issue]);
};

export const blockingIssues = (
  subject: ConstraintSubject,
  constraints: BlockingIssue[],
  rules: Rules,
): BlockingIssue[] =>
  BLOCKING_ISSUE_ORDER.filter(
    (issue) => constraints.includes(issue) && CHECKS[issue](subject, rules),
  );
