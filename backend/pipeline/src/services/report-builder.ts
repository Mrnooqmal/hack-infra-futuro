import type { Evaluation, Report, Source } from '@hif/contracts';
import type {
  CaseFileDelivery,
  ProcedureRoute,
} from '../../../src/services/case-file-agent/tools/deliver-report.ts';
import { rulesEngineSource } from '../../../src/services/case-file-agent/rules-engine-source.ts';
import { PREGENERATED, REPORT_ID_PREFIX, STAY_TEMPLATE_PREFIX } from '../constants/case-files.ts';

export interface DeliveryRecord {
  settlement_id: string;
  land_id: string | null;
  agent_run_id: string;
  delivery: CaseFileDelivery;
}

export interface ReportInput {
  evaluation: Evaluation;
  record: DeliveryRecord;
  knownSources: Source[];
  generatedAt: string;
}

type ReportBody = Omit<Report, 'sources'>;

const templateRecommendation = (route: ProcedureRoute): Report['recommendation'] =>
  route.template_id.startsWith(STAY_TEMPLATE_PREFIX) ? 'stay' : 'relocate';

const assertSameSettlement = (evaluation: Evaluation, record: DeliveryRecord): void => {
  if (evaluation.settlement_id !== record.settlement_id) {
    throw new Error(
      `Evaluation ${evaluation.settlement_id} does not match delivery ${record.settlement_id}`,
    );
  }
};

const assertRouteFitsEvaluation = (evaluation: Evaluation, route: ProcedureRoute | null): void => {
  if (!route || evaluation.recommendation === 'insufficient_information') {
    return;
  }
  const implied = templateRecommendation(route);
  if (implied !== evaluation.recommendation) {
    throw new Error(
      `Template ${route.template_id} implies ${implied} but ${evaluation.settlement_id} evaluates to ${evaluation.recommendation}`,
    );
  }
};

const assertLandFitsEvaluation = (evaluation: Evaluation, landId: string | null): void => {
  if (evaluation.recommendation === 'stay' && landId !== null) {
    throw new Error(`Stay report for ${evaluation.settlement_id} must not name land ${landId}`);
  }
  if (landId === null || evaluation.recommendation !== 'relocate') {
    return;
  }
  if (!evaluation.candidates.some((candidate) => candidate.land_id === landId)) {
    throw new Error(`Land ${landId} is not a candidate of ${evaluation.settlement_id}`);
  }
};

const reportRoute = (evaluation: Evaluation, route: ProcedureRoute | null) =>
  evaluation.recommendation === 'insufficient_information' ? null : route;

export const citedSourceIds = (report: ReportBody): string[] => {
  const ids = [
    ...report.summary.source_ids,
    ...report.criteria.flatMap((criterion) => criterion.source_ids),
    ...report.legal_layer.flatMap((item) => item.source_ids),
    ...(report.procedure_route?.steps ?? []).flatMap((step) => [
      ...step.legal_basis_source_ids,
      ...step.evidence_source_ids,
    ]),
    ...report.drafts.flatMap((draft) => draft.source_ids),
  ];
  return [...new Set(ids)].sort();
};

const withReadExcerpt = (known: Source, read: Source | undefined): Source =>
  read?.excerpt ? { ...known, excerpt: read.excerpt } : known;

const mergeSources = (delivered: Source[], known: Source[]): Map<string, Source> => {
  const readById = new Map(delivered.map((source) => [source.id, source]));
  const merged = new Map(readById);
  known.forEach((source) =>
    merged.set(source.id, withReadExcerpt(source, readById.get(source.id))),
  );
  return merged;
};

const resolveSources = (ids: string[], delivered: Source[], known: Source[]): Source[] => {
  const byId = mergeSources(delivered, known);
  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    throw new Error(`Cited sources not found: ${missing.join(', ')}`);
  }
  return ids.map((id) => byId.get(id) as Source);
};

const reportBody = ({ evaluation, record, generatedAt }: ReportInput): ReportBody => ({
  id: `${REPORT_ID_PREFIX}-${record.settlement_id}`,
  settlement_id: record.settlement_id,
  land_id: record.land_id,
  recommendation: evaluation.recommendation,
  summary: record.delivery.summary,
  criteria: evaluation.criteria,
  legal_layer: record.delivery.legal_layer,
  procedure_route: reportRoute(evaluation, record.delivery.procedure_route),
  missing_data: record.delivery.missing_data,
  rules_version: evaluation.rules_version,
  generated_at: generatedAt,
  generated_by: PREGENERATED,
  coverage: evaluation.coverage,
  drafts: record.delivery.drafts,
  agent_run_id: record.agent_run_id,
});

export const buildReport = (input: ReportInput): Report => {
  const { evaluation, record, knownSources } = input;
  assertSameSettlement(evaluation, record);
  assertRouteFitsEvaluation(evaluation, record.delivery.procedure_route);
  assertLandFitsEvaluation(evaluation, record.land_id);
  const body = reportBody(input);
  return {
    ...body,
    sources: resolveSources(citedSourceIds(body), record.delivery.sources, [
      rulesEngineSource(evaluation),
      ...knownSources,
    ]),
  };
};
