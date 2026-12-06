import type { CommuneSummary, Evaluation } from '@hif/contracts';
import type { SourceRecord } from '../types/settlement.ts';

export const emittedSourceIds = (
  evaluations: Evaluation[],
  summaries: CommuneSummary[],
): Set<string> =>
  new Set([
    ...evaluations.flatMap((evaluation) => [
      ...evaluation.criteria.flatMap((criterion) => criterion.source_ids),
      ...evaluation.candidates.flatMap((candidate) =>
        candidate.breakdown.flatMap((item) => item.source_ids),
      ),
    ]),
    ...summaries.flatMap((summary) => summary.source_ids),
  ]);

export const missingSourceIds = (
  evaluations: Evaluation[],
  summaries: CommuneSummary[],
  sources: SourceRecord[],
): string[] => {
  const known = new Set(sources.map((source) => source.id));
  return [...emittedSourceIds(evaluations, summaries)].filter((id) => !known.has(id)).sort();
};

export const assertKnownSources = (
  evaluations: Evaluation[],
  summaries: CommuneSummary[],
  sources: SourceRecord[],
): void => {
  const missing = missingSourceIds(evaluations, summaries, sources);
  if (missing.length > 0) {
    throw new Error(`Source ids missing from sources.json: ${missing.join(', ')}`);
  }
};
