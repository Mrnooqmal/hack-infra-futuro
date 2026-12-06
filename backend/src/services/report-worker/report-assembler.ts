import type { AgentRun, Evaluation, Report, Source } from '@hif/contracts';
import { REPORT_MESSAGES, REPORT_SECTIONS } from '../../constants/report-messages';
import { MISSING_DATA_SOURCE_ID, REPORT_GENERATED_BY } from '../../constants/reports';
import type { CaseFileDelivery, ProcedureRoute } from '../case-file-agent/tools/deliver-report';

export interface AssembleInput {
  reportId: string;
  landId: string | null;
  evaluation: Evaluation;
  route: ProcedureRoute | null;
  delivery: CaseFileDelivery | null;
  agentStatus: AgentRun['status'];
  agentRunId: string;
  knownSources: Source[];
  now: Date;
}

type Draft = Omit<Report, 'sources'>;

const STATUSES_NEEDING_EVIDENCE = ['met', 'at_risk'];

const incompleteMissingData = (status: AgentRun['status']): string =>
  status === 'stopped_by_limit'
    ? REPORT_MESSAGES.agentLimitMissing
    : REPORT_MESSAGES.agentFailedMissing;

const withoutSources = (input: AssembleInput): Draft => {
  const { delivery, evaluation } = input;
  return {
    id: input.reportId,
    settlement_id: evaluation.settlement_id,
    land_id: input.landId,
    recommendation: evaluation.recommendation,
    summary: delivery?.summary ?? {
      text: REPORT_MESSAGES.agentIncompleteSummary,
      source_ids: [MISSING_DATA_SOURCE_ID],
    },
    criteria: evaluation.criteria,
    legal_layer: delivery?.legal_layer ?? [],
    procedure_route: delivery ? delivery.procedure_route : input.route,
    missing_data: delivery
      ? [...delivery.missing_data]
      : [incompleteMissingData(input.agentStatus)],
    rules_version: evaluation.rules_version,
    generated_at: input.now.toISOString(),
    generated_by: REPORT_GENERATED_BY,
    coverage: evaluation.coverage,
    drafts: delivery?.drafts ?? [],
    agent_run_id: input.agentRunId,
  };
};

export const citedSourceIds = (report: Draft): string[] => [
  ...report.summary.source_ids,
  ...report.criteria.flatMap((criterion) => criterion.source_ids),
  ...report.legal_layer.flatMap((item) => item.source_ids),
  ...(report.procedure_route?.steps ?? []).flatMap((step) => [
    ...step.legal_basis_source_ids,
    ...step.evidence_source_ids,
    ...(step.status_note?.source_ids ?? []),
  ]),
  ...report.drafts.flatMap((draft) => draft.source_ids),
  ...(report.briefing?.lines ?? []).flatMap((line) => line.source_ids),
];

const countDropped = (ids: string[], known: Set<string>): number =>
  ids.filter((id) => !known.has(id)).length;

const keepKnown = (ids: string[], known: Set<string>): string[] =>
  ids.filter((id) => known.has(id));

interface Filtered<Value> {
  value: Value;
  notes: string[];
}

const filterSummary = (
  summary: Draft['summary'],
  known: Set<string>,
): Filtered<Draft['summary']> => {
  const kept = keepKnown(summary.source_ids, known);
  const dropped = summary.source_ids.length - kept.length;
  return {
    value: { ...summary, source_ids: kept.length > 0 ? kept : [MISSING_DATA_SOURCE_ID] },
    notes: dropped > 0 ? [REPORT_MESSAGES.omittedSources(dropped, REPORT_SECTIONS.summary)] : [],
  };
};

const filterCriteria = (
  criteria: Draft['criteria'],
  known: Set<string>,
): Filtered<Draft['criteria']> => {
  const dropped = countDropped(
    criteria.flatMap((criterion) => criterion.source_ids),
    known,
  );
  return {
    value: criteria.map((criterion) => ({
      ...criterion,
      source_ids: keepKnown(criterion.source_ids, known),
    })),
    notes: dropped > 0 ? [REPORT_MESSAGES.omittedSources(dropped, REPORT_SECTIONS.criteria)] : [],
  };
};

const filterItemsWithSources = <Item extends { source_ids: string[] }>(
  items: Item[],
  known: Set<string>,
  where: string,
): Filtered<Item[]> => {
  const droppedIds = countDropped(
    items.flatMap((item) => item.source_ids),
    known,
  );
  const kept = items
    .map((item) => ({ ...item, source_ids: keepKnown(item.source_ids, known) }))
    .filter((item) => item.source_ids.length > 0);
  const droppedItems = items.length - kept.length;
  return {
    value: kept,
    notes: [
      ...(droppedIds > 0 ? [REPORT_MESSAGES.omittedSources(droppedIds, where)] : []),
      ...(droppedItems > 0 ? [REPORT_MESSAGES.omittedItems(droppedItems, where)] : []),
    ],
  };
};

const filterRoute = (
  route: Draft['procedure_route'],
  known: Set<string>,
): Filtered<Draft['procedure_route']> => {
  if (!route) {
    return { value: route, notes: [] };
  }
  const notes: string[] = [];
  let totalDropped = 0;
  const steps = route.steps.map((step) => {
    const basis = keepKnown(step.legal_basis_source_ids, known);
    const evidence = keepKnown(step.evidence_source_ids, known);
    const droppedIds =
      step.legal_basis_source_ids.length -
      basis.length +
      (step.evidence_source_ids.length - evidence.length);
    totalDropped += droppedIds;
    const lostEvidence = STATUSES_NEEDING_EVIDENCE.includes(step.status) && evidence.length === 0;
    if (lostEvidence) {
      notes.push(REPORT_MESSAGES.stepDowngraded(step.order));
    }
    return {
      ...step,
      legal_basis_source_ids: basis,
      evidence_source_ids: evidence,
      status: lostEvidence ? ('unknown' as const) : step.status,
    };
  });
  return {
    value: { ...route, steps },
    notes: [
      ...(totalDropped > 0
        ? [REPORT_MESSAGES.omittedSources(totalDropped, REPORT_SECTIONS.route)]
        : []),
      ...notes,
    ],
  };
};

const knownIds = (pool: Source[]): Set<string> => new Set(pool.map((source) => source.id));

const sourcesFor = (report: Draft, pool: Source[]): Source[] => {
  const byId = new Map(pool.map((source) => [source.id, source]));
  return [...new Set(citedSourceIds(report))].flatMap((id) => byId.get(id) ?? []);
};

export const unresolvedSourceIds = (report: Report): string[] => {
  const present = new Set(report.sources.map((source) => source.id));
  return [...new Set(citedSourceIds(report))].filter((id) => !present.has(id));
};

export const assembleReport = (input: AssembleInput): Report => {
  const base = withoutSources(input);
  const pool = [...(input.delivery?.sources ?? []), ...input.knownSources];
  const known = knownIds(pool);
  const summary = filterSummary(base.summary, known);
  const criteria = filterCriteria(base.criteria, known);
  const legal = filterItemsWithSources(base.legal_layer, known, REPORT_SECTIONS.legalLayer);
  const route = filterRoute(base.procedure_route, known);
  const drafts = filterItemsWithSources(base.drafts, known, REPORT_SECTIONS.drafts);
  const clean: Draft = {
    ...base,
    summary: summary.value,
    criteria: criteria.value,
    legal_layer: legal.value,
    procedure_route: route.value,
    drafts: drafts.value,
    missing_data: [
      ...base.missing_data,
      ...summary.notes,
      ...criteria.notes,
      ...legal.notes,
      ...route.notes,
      ...drafts.notes,
    ],
  };
  return { ...clean, sources: sourcesFor(clean, pool) };
};
