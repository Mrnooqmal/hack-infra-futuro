import type { DocumentReview, DocumentReviewItem } from '@hif/contracts';
import { CROSS_CHECK_RESULTS } from './document-checklists';

type ItemResult = DocumentReviewItem['result'];
type Verdict = DocumentReview['verdict'];

export const ITEM_RESULTS = {
  ok: 'ok',
  mismatch: 'mismatch',
  missing: 'missing',
  notChecked: 'not_checked',
} as const satisfies Record<string, ItemResult>;

export const ITEM_CHECKS = {
  code: 'code',
  person: 'person',
} as const satisfies Record<string, NonNullable<DocumentReviewItem['check']>>;

export const VERDICTS = {
  meets: 'meets',
  meetsWithObservations: 'meets_with_observations',
  doesNotMeet: 'does_not_meet',
  unidentified: 'unidentified',
} as const satisfies Record<string, Verdict>;

export const FACT_TO_ITEM_RESULT: Record<string, ItemResult> = {
  [CROSS_CHECK_RESULTS.present]: ITEM_RESULTS.ok,
  [CROSS_CHECK_RESULTS.match]: ITEM_RESULTS.ok,
  [CROSS_CHECK_RESULTS.mismatch]: ITEM_RESULTS.mismatch,
  [CROSS_CHECK_RESULTS.notDeclared]: ITEM_RESULTS.missing,
  [CROSS_CHECK_RESULTS.noCaseValue]: ITEM_RESULTS.notChecked,
  [CROSS_CHECK_RESULTS.referenceOnly]: ITEM_RESULTS.notChecked,
};

export const ITEM_RESULT_PRECEDENCE: ItemResult[] = [
  ITEM_RESULTS.mismatch,
  ITEM_RESULTS.missing,
  ITEM_RESULTS.notChecked,
];

export const FOUND_VALUES_SEPARATOR = '; ';

export const IDENTIFIED_BY = {
  text: 'text',
  agent: 'agent',
} as const;
