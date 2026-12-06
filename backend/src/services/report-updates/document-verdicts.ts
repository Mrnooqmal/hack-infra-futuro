import type { CaseDocument, Report, Source } from '@hif/contracts';
import { DOCUMENT_SOURCE_TEXTS, STEP_NOTE_TEXTS } from '../../constants/report-briefing';
import { citedSourceIds } from '../report-worker/report-assembler';
import { isLockedByRiskRule, riskNote } from './route-annotations';
import { isConfirmedByPerson } from './step-confirmations';

type Route = NonNullable<Report['procedure_route']>;
type Step = Route['steps'][number];
type Review = NonNullable<CaseDocument['review']>;
type ReviewItem = Review['items'][number];
type Verdict = Review['verdict'];

export interface ReviewedDocument {
  document_id: string;
  source_id: string;
  review: Review;
}

export interface StepChange {
  order: number;
  stepId: string;
  from: Step['status'];
  to: Step['status'];
  documentId: string | null;
}

export interface VerdictResult {
  report: Report;
  changes: StepChange[];
}

const VERDICT_RANK: Record<Verdict, number> = {
  meets: 3,
  meets_with_observations: 2,
  does_not_meet: 1,
  unidentified: 0,
};

const display = (value: ReviewItem['found']): string => String(value);

export const reviewedDocuments = (documents: CaseDocument[]): ReviewedDocument[] =>
  documents.flatMap((document) =>
    document.status === 'ready' && document.review && document.review.verdict !== 'unidentified'
      ? [
          {
            document_id: document.document_id,
            source_id: document.source_id,
            review: document.review,
          },
        ]
      : [],
  );

const bestFor = (stepId: string, documents: ReviewedDocument[]): ReviewedDocument | null =>
  documents
    .filter((document) => document.review.step_ids.includes(stepId))
    .sort(
      (a, b) =>
        VERDICT_RANK[b.review.verdict] - VERDICT_RANK[a.review.verdict] ||
        b.review.reviewed_at.localeCompare(a.review.reviewed_at) ||
        a.document_id.localeCompare(b.document_id),
    )[0] ?? null;

const documentName = (review: Review): string =>
  review.title ?? DOCUMENT_SOURCE_TEXTS.fallbackTitle;

const documentNote = (review: Review): string => {
  const name = documentName(review);
  if (review.verdict === 'meets') {
    return STEP_NOTE_TEXTS.meets(name, review.items.length);
  }
  if (review.verdict === 'meets_with_observations') {
    const open = review.items.filter(
      (item) => item.result === 'missing' || item.result === 'not_checked',
    );
    return STEP_NOTE_TEXTS.meetsWithObservations(
      name,
      open.map((item) => item.requirement),
    );
  }
  const mismatches = review.items
    .filter((item) => item.result === 'mismatch')
    .map((item) =>
      STEP_NOTE_TEXTS.mismatch(item.requirement, display(item.expected), display(item.found)),
    );
  return STEP_NOTE_TEXTS.doesNotMeet(name, mismatches);
};

const statusFor = (step: Step, verdict: Verdict): Step['status'] => {
  if (isLockedByRiskRule(step)) {
    return 'at_risk';
  }
  if (verdict === 'meets' || step.status === 'met') {
    return 'met';
  }
  return verdict === 'meets_with_observations' ? 'at_risk' : 'missing';
};

const noteText = (step: Step, document: ReviewedDocument, status: Step['status']): string => {
  const base = documentNote(document.review);
  if (isLockedByRiskRule(step)) {
    return STEP_NOTE_TEXTS.keptByRiskRule(STEP_NOTE_TEXTS.riskRule, base);
  }
  return document.review.verdict !== 'meets' && status === 'met'
    ? STEP_NOTE_TEXTS.keptMet(base)
    : base;
};

const normIds = (review: Review, known: Set<string>): string[] =>
  review.items.flatMap((item) =>
    item.source_id && known.has(item.source_id) ? [item.source_id] : [],
  );

const reviewedStep = (
  step: Step,
  document: ReviewedDocument,
  known: Set<string>,
  now: Date,
): Step => {
  const status = statusFor(step, document.review.verdict);
  const riskIds = isLockedByRiskRule(step) ? (step.status_note?.source_ids ?? []) : [];
  return {
    ...step,
    status,
    evidence_source_ids: [...new Set([...step.evidence_source_ids, document.source_id])],
    status_note: {
      text: noteText(step, document, status),
      source_ids: [
        ...new Set([document.source_id, ...riskIds, ...normIds(document.review, known)]),
      ],
      origin: isLockedByRiskRule(step) ? 'risk_rule' : 'document_review',
      document_id: document.document_id,
      previous_status: step.status,
      updated_at: now.toISOString(),
    },
  };
};

const sameOutcome = (before: Step, after: Step): boolean =>
  before.status === after.status &&
  before.status_note?.document_id === after.status_note?.document_id &&
  before.status_note?.text === after.status_note?.text &&
  before.evidence_source_ids.length === after.evidence_source_ids.length;

export const documentSource = (document: ReviewedDocument): Source => {
  const found = document.review.items.flatMap((item) =>
    item.found === null || item.found === undefined
      ? []
      : [DOCUMENT_SOURCE_TEXTS.excerptItem(item.requirement, display(item.found))],
  );
  const title = documentName(document.review);
  return {
    id: document.source_id,
    type: 'uploaded_document',
    title,
    url: null,
    reference: document.document_id,
    excerpt: found.length > 0 ? found.join('. ') : title,
    data_date: null,
    retrieved_at: document.review.reviewed_at,
  };
};

export interface ApplyVerdictsInput {
  report: Report;
  documents: ReviewedDocument[];
  knownSources: Source[];
  now: Date;
  retiredSourceIds?: string[];
}

const RESTORED_STATUS: Step['status'] = 'unknown';

const isDocumentDriven = (step: Step): boolean =>
  step.status_note?.origin === 'document_review' ||
  (step.status_note?.origin === 'risk_rule' && step.status_note.document_id != null);

const restoredStep = (
  step: Step,
  retired: Set<string>,
  now: Date,
  fallbackStatus: Step['status'],
): Step => {
  const evidence = step.evidence_source_ids.filter((id) => !retired.has(id));
  if (isLockedByRiskRule(step)) {
    return {
      ...step,
      status: 'at_risk',
      evidence_source_ids: evidence,
      status_note: riskNote({ order: step.order, sourceIds: evidence }, now),
    };
  }
  return {
    ...step,
    status: step.status_note?.previous_status ?? fallbackStatus,
    evidence_source_ids: evidence,
    status_note: null,
  };
};

interface StepContext {
  documents: ReviewedDocument[];
  known: Set<string>;
  retired: Set<string>;
  now: Date;
}

const recalculatedStep = (step: Step, context: StepContext): Step => {
  if (isConfirmedByPerson(step)) {
    return step;
  }
  const document = step.step_id ? bestFor(step.step_id, context.documents) : null;
  const base = isDocumentDriven(step)
    ? restoredStep(step, context.retired, context.now, document ? step.status : RESTORED_STATUS)
    : step;
  return document ? reviewedStep(base, document, context.known, context.now) : base;
};

const withSources = (report: Report, added: Source[], known: Source[], ids: string[]): Source[] => {
  const present = new Map(report.sources.map((source) => [source.id, source]));
  added.forEach((source) => present.set(source.id, source));
  const pool = new Map(known.map((source) => [source.id, source]));
  ids.forEach((id) => {
    const source = pool.get(id);
    if (!present.has(id) && source) {
      present.set(id, source);
    }
  });
  return [...present.values()];
};

const withoutUncitedRetired = (report: Report, retired: Set<string>): Source[] => {
  const cited = new Set(citedSourceIds({ ...report, briefing: null }));
  return report.sources.filter(
    (source) =>
      !(retired.has(source.id) && source.type === 'uploaded_document' && !cited.has(source.id)),
  );
};

export const applyDocumentVerdicts = (input: ApplyVerdictsInput): VerdictResult => {
  const route = input.report.procedure_route;
  if (!route) {
    return { report: input.report, changes: [] };
  }
  const retired = new Set(input.retiredSourceIds ?? []);
  const context: StepContext = {
    documents: input.documents,
    known: new Set([...input.report.sources, ...input.knownSources].map((source) => source.id)),
    retired,
    now: input.now,
  };
  const changes: StepChange[] = [];
  const steps = route.steps.map((step) => {
    const next = recalculatedStep(step, context);
    if (sameOutcome(step, next)) {
      return step;
    }
    changes.push({
      order: step.order,
      stepId: step.step_id ?? '',
      from: step.status,
      to: next.status,
      documentId: next.status_note?.document_id ?? step.status_note?.document_id ?? null,
    });
    return next;
  });
  if (changes.length === 0) {
    return { report: input.report, changes };
  }
  const updated: Report = { ...input.report, procedure_route: { ...route, steps } };
  const used = input.documents.filter((document) =>
    steps.some((step) => step.status_note?.document_id === document.document_id),
  );
  const citedNorms = steps.flatMap((step) => step.status_note?.source_ids ?? []);
  return {
    report: {
      ...updated,
      sources: withoutUncitedRetired(
        {
          ...updated,
          sources: withSources(updated, used.map(documentSource), input.knownSources, citedNorms),
        },
        retired,
      ),
    },
    changes,
  };
};
