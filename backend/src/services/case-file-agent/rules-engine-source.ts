import type { Evaluation, Source } from '@hif/contracts';
import { RULES_ENGINE_SOURCE_TEXTS } from '../../constants/case-file-agent-messages';

export const RULES_ENGINE_SOURCE_TYPE = 'rules_engine';

export const eligibleCandidateCount = (evaluation: Evaluation): number =>
  evaluation.candidates.filter((candidate) => (candidate.blocking_issues ?? []).length === 0)
    .length;

export const rulesEngineSourceId = (evaluation: Evaluation): string =>
  `${RULES_ENGINE_SOURCE_TYPE}:${evaluation.rules_version}:${evaluation.settlement_id}`;

const coverageText = (coverage: Evaluation['coverage']): string | null =>
  coverage &&
  RULES_ENGINE_SOURCE_TEXTS.coverage(
    coverage.covered_households,
    coverage.households,
    coverage.households - coverage.covered_households,
    coverage.status,
  );

const excerptOf = (evaluation: Evaluation): string =>
  [
    RULES_ENGINE_SOURCE_TEXTS.recommendation(evaluation.recommendation),
    coverageText(evaluation.coverage),
    RULES_ENGINE_SOURCE_TEXTS.eligible(eligibleCandidateCount(evaluation)),
  ]
    .filter((part): part is string => part !== null)
    .join(' ');

export const rulesEngineSource = (evaluation: Evaluation): Source => ({
  id: rulesEngineSourceId(evaluation),
  type: RULES_ENGINE_SOURCE_TYPE,
  title: RULES_ENGINE_SOURCE_TEXTS.title(evaluation.rules_version),
  url: null,
  reference: evaluation.settlement_id,
  excerpt: excerptOf(evaluation),
  data_date: evaluation.generated_at.slice(0, 10),
  retrieved_at: evaluation.generated_at,
});
