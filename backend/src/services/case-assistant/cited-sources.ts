import type { Report } from '@hif/contracts';
import {
  CASE_ASSISTANT_LIMITS,
  CASE_ASSISTANT_SECTION_ALIASES,
} from '../../constants/case-assistant';

type BriefingLine = NonNullable<Report['briefing']>['lines'][number];
type Step = NonNullable<Report['procedure_route']>['steps'][number];

const STEP_REFERENCE = /(?:step|paso)[^0-9]{0,3}(\d+)/i;

const normalize = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, '_');

const stepSources = (step: Step): string[] => [
  ...step.legal_basis_source_ids,
  ...step.evidence_source_ids,
  ...(step.status_note?.source_ids ?? []),
];

const briefingKindOf = (reference: string): BriefingLine['kind'] | null => {
  const key = normalize(reference);
  const match = CASE_ASSISTANT_SECTION_ALIASES.find(({ aliases }) =>
    aliases.some((alias) => key.includes(alias)),
  );
  return match?.kind ?? null;
};

const sectionSources = (reference: string, report: Report): string[] => {
  const stepOrder = STEP_REFERENCE.exec(reference)?.[1];
  if (stepOrder) {
    const step = report.procedure_route?.steps.find((item) => item.order === Number(stepOrder));
    return step ? stepSources(step) : [];
  }
  const kind = briefingKindOf(reference);
  return kind
    ? (report.briefing?.lines ?? [])
        .filter((line) => line.kind === kind)
        .flatMap((line) => line.source_ids)
    : [];
};

export const citedSources = (references: string[], report: Report): string[] => {
  const known = new Set(report.sources.map((source) => source.id));
  const resolved = references.flatMap((reference) =>
    known.has(reference) ? [reference] : sectionSources(reference, report),
  );
  return [...new Set(resolved)]
    .filter((id) => known.has(id))
    .slice(0, CASE_ASSISTANT_LIMITS.sourcesPerAnswer);
};
