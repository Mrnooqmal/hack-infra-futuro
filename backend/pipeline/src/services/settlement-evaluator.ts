import type { Settlement } from '@hif/contracts';
import { CRITERION_KEYS, MISSING_RISK_LEVEL } from '../constants/engine.ts';
import { blockingIssues } from './hard-constraints.ts';
import { scoredRiskTypes } from './scoring.ts';
import type { Candidate, Criterion, Recommendation, Rules } from '../types/engine.ts';

const KNOWN_CHECKS: Record<string, (settlement: Settlement) => boolean> = {
  prc_zone: (settlement) =>
    Boolean(settlement.prc_zone) && settlement.prc_zone?.residential_allowed !== null,
};

export const recommend = (settlement: Settlement, rules: Rules): Recommendation => {
  if (blockingIssues(settlement, rules.stay.blocking, rules).length > 0) {
    return 'relocate';
  }
  const known = rules.stay.requires_known.every((key) => KNOWN_CHECKS[key]?.(settlement) ?? false);
  return known ? 'stay' : 'insufficient_information';
};

const zoneSourceIds = (settlement: Settlement): string[] =>
  settlement.prc_zone?.source_id ? [settlement.prc_zone.source_id] : [];

const zoneCriteria = (settlement: Settlement, rules: Rules): Criterion[] => {
  const zone = settlement.prc_zone;
  const residential = zone?.residential_allowed ?? null;
  return [
    {
      key: CRITERION_KEYS.prcZoneKnown,
      label: rules.criteria_labels[CRITERION_KEYS.prcZoneKnown] ?? CRITERION_KEYS.prcZoneKnown,
      value: zone?.code ?? null,
      passes: zone ? true : null,
      source_ids: zoneSourceIds(settlement),
    },
    {
      key: CRITERION_KEYS.residentialAllowed,
      label:
        rules.criteria_labels[CRITERION_KEYS.residentialAllowed] ??
        CRITERION_KEYS.residentialAllowed,
      value: residential,
      passes: residential,
      source_ids: zoneSourceIds(settlement),
    },
  ];
};

const riskCriteria = (settlement: Settlement, rules: Rules): Criterion[] =>
  scoredRiskTypes(rules).map((type) => {
    const key = `${CRITERION_KEYS.riskPrefix}${type}`;
    const risk = settlement.risks.find((item) => item.type === type);
    const level = risk?.level ?? MISSING_RISK_LEVEL;
    return {
      key,
      label: rules.criteria_labels[key] ?? key,
      value: level,
      passes:
        level === MISSING_RISK_LEVEL
          ? null
          : !rules.candidate_filters.exclude_risk_levels.includes(level),
      source_ids: risk ? [risk.source_id] : [],
    };
  });

const WITHOUT_DATA_KEYS = [CRITERION_KEYS.services, CRITERION_KEYS.legalClean];

const withoutDataCriteria = (candidates: Candidate[], rules: Rules): Criterion[] =>
  WITHOUT_DATA_KEYS.filter((key) =>
    candidates.every((c) => c.breakdown.find((item) => item.key === key)?.raw_value === null),
  ).map((key) => ({
    key,
    label: rules.criteria_labels[key] ?? key,
    value: null,
    passes: null,
    source_ids: [],
  }));

export const settlementCriteria = (
  settlement: Settlement,
  candidates: Candidate[],
  rules: Rules,
): Criterion[] => [
  ...zoneCriteria(settlement, rules),
  ...riskCriteria(settlement, rules),
  ...withoutDataCriteria(candidates, rules),
];
