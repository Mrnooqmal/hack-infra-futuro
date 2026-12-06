import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { ToolError } from '@anthropic-ai/sdk/lib/tools/ToolError';
import type { Report, Source } from '@hif/contracts';
import { z } from 'zod/v4';
import toolPrompts from '../../../../prompts/case-file-agent/tools.json' with { type: 'json' };
import {
  CASE_FILE_TOOL_NAMES,
  MAX_DRAFT_GROUNDS,
  STATUSES_REQUIRING_EVIDENCE,
} from '../../../constants/case-file-agent';
import { DELIVERY_MESSAGES, DRAFT_MESSAGES } from '../../../constants/case-file-agent-messages';
import type { AgentRunRecorder } from '../agent-run-recorder';
import { checkCitations, type CitationProblem } from '../citation-validator';
import type { DraftFacts } from '../draft-facts';
import { draftTemplateFor, prepareDraft, type Draft } from '../drafts';
import type { SourceRegistry } from '../source-registry';

export type ProcedureRoute = NonNullable<Report['procedure_route']>;

export interface CaseFileDelivery {
  summary: Report['summary'];
  legal_layer: Report['legal_layer'];
  procedure_route: ProcedureRoute | null;
  missing_data: string[];
  drafts: Report['drafts'];
  sources: Source[];
}

export interface DeliveryContext {
  registry: SourceRegistry;
  recorder: AgentRunRecorder;
  route: ProcedureRoute | null;
  lockedStepOrders: number[];
  reportId: string;
  draftFacts: DraftFacts;
  onDelivered: (delivery: CaseFileDelivery) => void;
}

const PROMPT = toolPrompts[CASE_FILE_TOOL_NAMES.deliverReport];

const sourceIds = z.array(z.string().min(1));

const DELIVERY_SCHEMA = z.object({
  summary: z.object({
    text: z.string().min(1).describe(PROMPT.fields.summary),
    source_ids: sourceIds.min(1),
  }),
  legal_layer: z
    .array(
      z.object({
        kind: z.enum(['dictamen', 'ruling', 'norm']),
        statement: z.string().min(1),
        source_ids: sourceIds.min(1),
      }),
    )
    .describe(PROMPT.fields.legal_layer),
  route_review: z
    .array(
      z.object({
        order: z.number().int(),
        status: z.enum(['met', 'missing', 'at_risk', 'unknown']),
        evidence_source_ids: sourceIds,
      }),
    )
    .describe(PROMPT.fields.route_review),
  missing_data: z.array(z.string().min(1)).describe(PROMPT.fields.missing_data),
  draft_grounds: z
    .array(
      z.object({
        statement: z.string().min(1),
        source_ids: sourceIds.min(1),
      }),
    )
    .max(MAX_DRAFT_GROUNDS)
    .default([])
    .describe(PROMPT.fields.draft_grounds),
});

type DeliveryInput = z.infer<typeof DELIVERY_SCHEMA>;
type RouteReview = DeliveryInput['route_review'][number];

const citedIds = (input: DeliveryInput): string[] => [
  ...input.summary.source_ids,
  ...input.legal_layer.flatMap((item) => item.source_ids),
  ...input.route_review.flatMap((review) => review.evidence_source_ids),
  ...input.draft_grounds.flatMap((ground) => ground.source_ids),
];

const routeProblems = (input: DeliveryInput, route: ProcedureRoute | null): string[] => {
  const expected = (route?.steps ?? []).map((step) => step.order).sort((a, b) => a - b);
  const received = input.route_review.map((review) => review.order).sort((a, b) => a - b);
  const sameOrders =
    expected.length === received.length && expected.every((order, i) => order === received[i]);
  const unsupported = input.route_review
    .filter(
      (review) =>
        STATUSES_REQUIRING_EVIDENCE.includes(review.status) &&
        review.evidence_source_ids.length === 0,
    )
    .map((review) => DELIVERY_MESSAGES.statusWithoutEvidence(review.order, review.status));
  return [...(sameOrders ? [] : [DELIVERY_MESSAGES.routeOrders(expected)]), ...unsupported];
};

const citationText = (problem: CitationProblem): string =>
  DELIVERY_MESSAGES.citation(problem.source_id, problem.reason);

type RouteStep = ProcedureRoute['steps'][number];

const lockedStep = (step: RouteStep, review: RouteReview | undefined): RouteStep => ({
  ...step,
  evidence_source_ids: [
    ...new Set([...step.evidence_source_ids, ...(review?.evidence_source_ids ?? [])]),
  ],
});

const reviewedStep = (step: RouteStep, review: RouteReview | undefined): RouteStep => ({
  ...step,
  status: review?.status ?? step.status,
  evidence_source_ids: review?.evidence_source_ids ?? step.evidence_source_ids,
});

const reviewedRoute = (
  route: ProcedureRoute | null,
  reviews: RouteReview[],
  lockedOrders: number[],
): ProcedureRoute | null =>
  route && {
    ...route,
    steps: route.steps.map((step) => {
      const review = reviews.find((item) => item.order === step.order);
      return lockedOrders.includes(step.order)
        ? lockedStep(step, review)
        : reviewedStep(step, review);
    }),
  };

const routeSourceIds = (route: ProcedureRoute | null): string[] =>
  (route?.steps ?? []).flatMap((step) => [
    ...step.legal_basis_source_ids,
    ...step.evidence_source_ids,
  ]);

const deliveredSources = (ids: string[], registry: SourceRegistry): Source[] =>
  [...new Set(ids)]
    .map((id) => registry.find(id))
    .filter((source): source is Source => source !== undefined);

const draftsFor = (input: DeliveryInput, context: DeliveryContext): Draft[] => {
  const template = draftTemplateFor(context.route);
  return template
    ? [prepareDraft(template, context.reportId, context.draftFacts, input.draft_grounds)]
    : [];
};

const toDelivery = (input: DeliveryInput, context: DeliveryContext): CaseFileDelivery => {
  const procedureRoute = reviewedRoute(context.route, input.route_review, context.lockedStepOrders);
  const drafts = draftsFor(input, context);
  return {
    summary: input.summary,
    legal_layer: input.legal_layer,
    procedure_route: procedureRoute,
    missing_data: input.missing_data,
    drafts,
    sources: deliveredSources(
      [
        ...citedIds(input),
        ...routeSourceIds(procedureRoute),
        ...drafts.flatMap((draft) => draft.source_ids),
      ],
      context.registry,
    ),
  };
};

const recordReviewedSteps = (recorder: AgentRunRecorder, route: ProcedureRoute | null): void => {
  (route?.steps ?? []).forEach((step) =>
    recorder.addStep({
      kind: 'check_requirement',
      summary: DELIVERY_MESSAGES.stepReviewed(step.order, step.title, step.status),
      tool: CASE_FILE_TOOL_NAMES.deliverReport,
      input: { order: step.order },
      source_ids: step.evidence_source_ids,
      result: 'ok',
    }),
  );
};

const recordDrafts = (recorder: AgentRunRecorder, drafts: Draft[], grounds: number): void => {
  drafts.forEach((draft) =>
    recorder.addStep({
      kind: 'draft',
      summary: DRAFT_MESSAGES.prepared(draft.title, grounds),
      tool: CASE_FILE_TOOL_NAMES.deliverReport,
      input: { kind: draft.kind },
      source_ids: draft.source_ids,
      result: 'ok',
    }),
  );
};

const reject = (context: DeliveryContext, problems: string[], ids: string[]): never => {
  context.recorder.addStep({
    kind: 'validation',
    summary: DELIVERY_MESSAGES.rejected(problems.length),
    tool: CASE_FILE_TOOL_NAMES.deliverReport,
    input: null,
    source_ids: ids,
    result: 'rejected',
  });
  throw new ToolError(DELIVERY_MESSAGES.rejectionForModel(problems));
};

export const deliverReportTool = (context: DeliveryContext) =>
  betaZodTool({
    name: CASE_FILE_TOOL_NAMES.deliverReport,
    description: PROMPT.description,
    inputSchema: DELIVERY_SCHEMA,
    run: async (input) => {
      const citations = checkCitations(citedIds(input), context.registry);
      const problems = [
        ...citations.problems.map(citationText),
        ...routeProblems(input, context.route),
      ];
      if (problems.length > 0) {
        return reject(
          context,
          problems,
          citations.problems.map((problem) => problem.source_id),
        );
      }
      const delivery = toDelivery(input, context);
      recordReviewedSteps(context.recorder, delivery.procedure_route);
      recordDrafts(context.recorder, delivery.drafts, input.draft_grounds.length);
      context.recorder.addStep({
        kind: 'validation',
        summary: DELIVERY_MESSAGES.accepted(input.legal_layer.length, input.route_review.length),
        tool: CASE_FILE_TOOL_NAMES.deliverReport,
        input: null,
        source_ids: delivery.sources.map((source) => source.id),
        result: 'ok',
      });
      context.onDelivered(delivery);
      return DELIVERY_MESSAGES.acceptedForModel;
    },
  });
