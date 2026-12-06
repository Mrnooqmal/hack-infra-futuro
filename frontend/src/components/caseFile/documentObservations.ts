import type { DocumentReviewItem, Report } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from '../map/format';
import { agentNote } from './agentNote';
import type { DocumentEntry } from './documentModel';

const T = TEXTS.caseFile.observations;
const V = TEXTS.caseFile.verdict;

export type ObservationIssue = { requirement: string; expected: string; found: string };

export type DocumentObservationsModel = {
  verdict: string;
  issues: ObservationIssue[];
  personCheck: string | null;
  agent: string | null;
  route: string[];
  reviewedAt: string | null;
  version: number | null;
};

const PROBLEM_RESULTS: DocumentReviewItem['result'][] = ['mismatch', 'missing'];

const valueOf = (value: DocumentReviewItem['expected']) => {
  if (value === null || value === undefined || value === '') return V.empty;
  if (typeof value === 'boolean') return value ? V.yes : V.no;
  return String(value);
};

const verdictLine = (doc: DocumentEntry, issues: DocumentReviewItem[]): string => {
  const review = doc.review;
  if (!review) return T.noVerdict;
  const codeItems = review.items.filter((item) => item.check !== 'person');
  if (review.verdict === 'unidentified') return T.unidentified;
  if (review.verdict === 'meets') return fillTemplate(T.meets, { n: codeItems.length });
  const first = issues[0];
  if (review.verdict === 'does_not_meet' && first) {
    return fillTemplate(T.doesNotMeet, {
      requirement: first.requirement.toLowerCase(),
      found: valueOf(first.found),
      expected: valueOf(first.expected),
    });
  }
  return first
    ? fillTemplate(T.withObservations, { requirement: first.requirement.toLowerCase() })
    : T.withObservationsGeneric;
};

const routeEffects = (doc: DocumentEntry, report: Report | null): string[] =>
  (report?.procedure_route?.steps ?? [])
    .filter((step) => doc.documentId !== null && step.status_note?.document_id === doc.documentId)
    .map((step) =>
      fillTemplate(T.routeEffect, {
        order: step.order,
        status: TEXTS.caseFile.routeStatus[step.status],
        note: step.status_note?.text ?? '',
      }),
    );

export const buildDocumentObservations = (
  doc: DocumentEntry,
  report: Report | null,
): DocumentObservationsModel => {
  const items = doc.review?.items ?? [];
  const problems = items.filter((item) => PROBLEM_RESULTS.includes(item.result));
  const person = items.filter((item) => item.check === 'person' && item.result === 'not_checked');
  return {
    verdict: verdictLine(doc, problems),
    issues: problems.map((item) => ({
      requirement: item.requirement,
      expected: valueOf(item.expected),
      found: valueOf(item.found),
    })),
    personCheck:
      person.length > 0
        ? fillTemplate(T.personCheck, { items: person.map((item) => item.requirement).join('; ') })
        : null,
    agent: doc.review?.identified_by === 'agent' ? agentNote(doc.review.identification_note) : null,
    route: routeEffects(doc, report),
    reviewedAt: doc.review?.reviewed_at ?? null,
    version: doc.version > 1 ? doc.version : null,
  };
};
