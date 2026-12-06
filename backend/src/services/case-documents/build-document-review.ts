import type { DocumentReview, DocumentReviewItem, Land } from '@hif/contracts';
import type { DocumentChecklist, DocumentChecklists } from '../../config/document-checklists';
import {
  FACT_TO_ITEM_RESULT,
  FOUND_VALUES_SEPARATOR,
  IDENTIFIED_BY,
  ITEM_RESULT_PRECEDENCE,
  ITEM_CHECKS,
  ITEM_RESULTS,
  VERDICTS,
} from '../../constants/document-review';
import { CROSS_CHECK_FIELDS, DOCUMENT_IDENTITY_ITEM_ID } from '../../constants/document-checklists';
import {
  reviewCaseDocuments,
  type CaseDocumentText,
  type CrossCheckFact,
} from '../case-file-agent/document-review';

export interface BuildDocumentReviewInput {
  document: CaseDocumentText;
  checklists: DocumentChecklists;
  land: Land | null;
  reviewedAt: string;
  agentIdentification?: AgentIdentification;
}

export interface AgentIdentification {
  checklistId: string | null;
  note: string | null;
}

type ChecklistItem = DocumentChecklist['items'][number];
type ItemResult = DocumentReviewItem['result'];

const itemResult = (facts: CrossCheckFact[]): ItemResult => {
  const results = facts.map((fact) => FACT_TO_ITEM_RESULT[fact.result] ?? ITEM_RESULTS.notChecked);
  if (results.length === 0) {
    return ITEM_RESULTS.notChecked;
  }
  return ITEM_RESULT_PRECEDENCE.find((result) => results.includes(result)) ?? ITEM_RESULTS.ok;
};

const scalar = (value: unknown): string | number | boolean | null =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? value
    : null;

const foundValue = (facts: CrossCheckFact[]): string | null => {
  const declared = facts.flatMap((fact) => (fact.declared === null ? [] : [fact.declared]));
  return declared.length > 0 ? declared.join(FOUND_VALUES_SEPARATOR) : null;
};

const checkOf = (item: ChecklistItem): NonNullable<DocumentReviewItem['check']> =>
  item.id === DOCUMENT_IDENTITY_ITEM_ID ||
  (item.cross_check !== undefined && item.cross_check !== CROSS_CHECK_FIELDS.risks)
    ? ITEM_CHECKS.code
    : ITEM_CHECKS.person;

const toItem = (item: ChecklistItem, facts: CrossCheckFact[]): DocumentReviewItem => {
  const own = facts.filter((fact) => fact.item_id === item.id);
  return {
    id: item.id,
    requirement: item.requirement,
    expected: own.length === 1 ? scalar(own[0]?.case_value) : null,
    found: foundValue(own),
    result: itemResult(own),
    check: checkOf(item),
    source_id: item.source_id ?? null,
  };
};

const verdictOf = (items: DocumentReviewItem[]): DocumentReview['verdict'] => {
  if (items.some((item) => item.result === ITEM_RESULTS.mismatch)) {
    return VERDICTS.doesNotMeet;
  }
  const checkedByCode = items.filter((item) => item.check === ITEM_CHECKS.code);
  return checkedByCode.length > 0 && checkedByCode.every((item) => item.result === ITEM_RESULTS.ok)
    ? VERDICTS.meets
    : VERDICTS.meetsWithObservations;
};

export const buildDocumentReview = ({
  document,
  checklists,
  land,
  reviewedAt,
  agentIdentification,
}: BuildDocumentReviewInput): DocumentReview => {
  const identification = agentIdentification
    ? { identified_by: IDENTIFIED_BY.agent, identification_note: agentIdentification.note }
    : { identified_by: IDENTIFIED_BY.text, identification_note: null };
  const reviewed = reviewCaseDocuments(
    [{ ...document, agent_checklist_id: agentIdentification?.checklistId ?? null }],
    checklists,
    land,
  )?.documents[0];
  const checklistId = reviewed?.checklist_id ?? null;
  const checklist = checklistId ? checklists[checklistId] : undefined;
  if (!reviewed || !checklist) {
    return {
      checklist_id: null,
      title: null,
      step_ids: [],
      verdict: VERDICTS.unidentified,
      items: [],
      reviewed_at: reviewedAt,
      ...identification,
    };
  }
  const items = checklist.items.map((item) => toItem(item, reviewed.cross_checks));
  return {
    checklist_id: checklistId,
    title: checklist.title,
    step_ids: checklist.step_ids,
    verdict: verdictOf(items),
    items,
    reviewed_at: reviewedAt,
    ...identification,
  };
};
