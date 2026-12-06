import type { Evaluation, Land, Settlement, Source } from '@hif/contracts';
import type { DocumentChecklists } from '../../config/document-checklists';
import { buildDraftFacts } from './draft-facts';
import { reviewCaseDocuments, type CaseDocumentText } from './document-review';
import {
  eligibleCandidateCount,
  rulesEngineSource,
  rulesEngineSourceId,
} from './rules-engine-source';
import type { AvailableDocument, AvailableNorm, CaseFileInput } from './run-agent';
import type { ProcedureRoute } from './tools/deliver-report';

export interface CaseSelection {
  settlement: Settlement;
  land: Land | null;
  evaluation: Evaluation | null;
  route: ProcedureRoute | null;
  lockedStepOrders: number[];
  routeSources: Source[];
  availableNorms: AvailableNorm[];
  availableDocuments: AvailableDocument[];
  knownSources: Source[];
  caseDocuments?: CaseDocumentText[];
  documentChecklists?: DocumentChecklists;
  runId: string;
  reportId: string;
}

const settlementContext = (settlement: Settlement) => ({
  id: settlement.id,
  commune: settlement.commune,
  households: settlement.households,
  land_ownership: settlement.land_ownership,
  fiscal_land_ids: settlement.fiscal_land_ids ?? [],
  prc_zone: settlement.prc_zone ?? null,
  risks: settlement.risks,
  eviction_rulings: settlement.eviction_rulings
    .filter((ruling) => ruling.confirmed_by_human)
    .map((ruling) => ({ source_id: ruling.source_id })),
  policy_status: settlement.policy_status,
  source_ids: settlement.source_ids,
});

const landContext = (land: Land) => ({
  id: land.id,
  rol: land.rol,
  commune: land.commune,
  area_m2: Math.round(land.area_m2),
  vacant: land.vacant,
  prc_zone: land.prc_zone ?? null,
  estimated_capacity_households: land.estimated_capacity_households ?? null,
  risks: land.risks,
  source_ids: land.source_ids,
});

const engineContext = (evaluation: Evaluation) => ({
  recommendation: evaluation.recommendation,
  rules_version: evaluation.rules_version,
  coverage: evaluation.coverage && {
    households: evaluation.coverage.households,
    covered_households: evaluation.coverage.covered_households,
    missing_households: evaluation.coverage.households - evaluation.coverage.covered_households,
    status: evaluation.coverage.status,
  },
  eligible_candidates: eligibleCandidateCount(evaluation),
  source_id: rulesEngineSourceId(evaluation),
});

const referencedSourceIds = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap(referencedSourceIds);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) =>
      (key === 'source_id' || key === 'source_ids') && item
        ? [item].flat().filter((id): id is string => typeof id === 'string')
        : referencedSourceIds(item),
    );
  }
  return [];
};

export const buildCaseInput = (selection: CaseSelection): CaseFileInput => {
  const documentsReview = reviewCaseDocuments(
    selection.caseDocuments ?? [],
    selection.documentChecklists ?? {},
    selection.land,
  );
  const caseContext = {
    settlement: settlementContext(selection.settlement),
    land: selection.land && landContext(selection.land),
    engine: selection.evaluation && engineContext(selection.evaluation),
    ...(documentsReview && {
      case_documents: {
        checklists: documentsReview.checklists,
        documents: documentsReview.documents,
      },
    }),
  };
  const referenced = new Set(referencedSourceIds(caseContext));
  return {
    run_id: selection.runId,
    report_id: selection.reportId,
    settlement_id: selection.settlement.id,
    land_id: selection.land?.id ?? null,
    case_context: caseContext,
    route: selection.route,
    locked_step_orders: selection.lockedStepOrders,
    available_norms: selection.availableNorms,
    available_documents: selection.availableDocuments,
    known_sources: [
      ...selection.routeSources,
      ...(selection.evaluation ? [rulesEngineSource(selection.evaluation)] : []),
      ...selection.knownSources.filter((source) => referenced.has(source.id)),
      ...(documentsReview?.sources ?? []),
    ],
    draft_facts: buildDraftFacts(selection.settlement, selection.land, selection.evaluation),
  };
};
