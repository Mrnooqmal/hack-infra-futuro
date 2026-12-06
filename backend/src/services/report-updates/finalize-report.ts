import type { Report, Source, StepConfirmation } from '@hif/contracts';
import { buildBriefing } from './briefing';
import { applyDocumentVerdicts, type ReviewedDocument, type StepChange } from './document-verdicts';
import { annotateRoute, type RiskLock } from './route-annotations';
import { applyStepConfirmations } from './step-confirmations';

const FIRST_REVISION = 1;

export interface FinalizeInput {
  report: Report;
  stepKeys: string[];
  riskLocks: RiskLock[];
  documents: ReviewedDocument[];
  confirmations?: StepConfirmation[];
  knownSources: Source[];
  rulesEngineSource: Source | null;
  now: Date;
}

const withSource = (sources: Source[], source: Source | null): Source[] =>
  source && !sources.some((present) => present.id === source.id) ? [...sources, source] : sources;

export const withBriefing = (report: Report): Report => ({
  ...report,
  briefing: buildBriefing(report),
});

export const finalizeReport = (input: FinalizeInput): Report => {
  const annotated: Report = {
    ...input.report,
    sources: withSource(input.report.sources, input.rulesEngineSource),
    procedure_route: annotateRoute({
      route: input.report.procedure_route,
      stepKeys: input.stepKeys,
      riskLocks: input.riskLocks,
      now: input.now,
    }),
  };
  const { report } = applyDocumentVerdicts({
    report: annotated,
    documents: input.documents,
    knownSources: input.knownSources,
    now: input.now,
  });
  return withBriefing({
    ...applyStepConfirmations(report, input.confirmations ?? []),
    revision: FIRST_REVISION,
    updated_at: input.now.toISOString(),
  });
};

export interface RefreshInput {
  report: Report;
  documents: ReviewedDocument[];
  retiredSourceIds?: string[];
  knownSources: Source[];
  now: Date;
}

export interface RefreshResult {
  report: Report;
  changes: StepChange[];
}

export const refreshReport = (input: RefreshInput): RefreshResult => {
  const { report, changes } = applyDocumentVerdicts(input);
  if (changes.length === 0) {
    return { report: input.report, changes };
  }
  return {
    report: withBriefing({
      ...report,
      revision: (input.report.revision ?? FIRST_REVISION) + 1,
      updated_at: input.now.toISOString(),
    }),
    changes,
  };
};
