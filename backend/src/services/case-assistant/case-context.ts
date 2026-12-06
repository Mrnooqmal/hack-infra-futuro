import type { CaseDocument, Report } from '@hif/contracts';
import { CASE_ASSISTANT_LIMITS } from '../../constants/case-assistant';
import { reviewedDocuments } from '../report-updates/document-verdicts';

type Step = NonNullable<Report['procedure_route']>['steps'][number];
type Criterion = Report['criteria'][number];

const stepView = (step: Step) => ({
  order: step.order,
  title: step.title,
  status: step.status,
  responsible: step.responsible,
  requirement: step.requirement,
  status_note: step.status_note?.text ?? null,
  expected_documents: (step.expected_documents ?? []).map((document) => document.title),
  source_ids: [
    ...step.legal_basis_source_ids,
    ...step.evidence_source_ids,
    ...(step.status_note?.source_ids ?? []),
  ],
});

const documentView = (document: ReturnType<typeof reviewedDocuments>[number]) => ({
  source_id: document.source_id,
  type: document.review.title,
  verdict: document.review.verdict,
  step_ids: document.review.step_ids,
  observations: document.review.items
    .filter((item) => item.result !== 'ok')
    .map((item) => ({ requirement: item.requirement, result: item.result })),
});

const criterionValue = (value: Criterion['value']): string | number | boolean | null => {
  if (typeof value === 'string') {
    return value.slice(0, CASE_ASSISTANT_LIMITS.criterionValueChars);
  }
  return typeof value === 'number' || typeof value === 'boolean' ? value : null;
};

const OPEN_STEP_STATUSES: Step['status'][] = ['missing', 'unknown'];

const criterionView = (criterion: Criterion) => ({
  key: criterion.key,
  label: criterion.label,
  value: criterionValue(criterion.value),
  passes: criterion.passes,
  source_ids: criterion.source_ids,
});

const sourceView = (source: Report['sources'][number]) => ({
  id: source.id,
  title: source.title,
  excerpt: source.excerpt?.slice(0, CASE_ASSISTANT_LIMITS.sourceExcerptChars) ?? null,
});

const openSteps = (steps: Step[]): number =>
  steps.filter((step) => OPEN_STEP_STATUSES.includes(step.status)).length;

export const caseContext = (report: Report, documents: CaseDocument[]) => ({
  campamento: {
    recommendation: report.recommendation,
    criteria: report.criteria.map(criterionView),
  },
  terreno_propuesto: report.land_id ? { land_id: report.land_id } : null,
  conteos: {
    tramites_pendientes: openSteps(report.procedure_route?.steps ?? []),
    datos_por_conseguir: report.missing_data.length,
  },
  briefing: report.briefing ?? null,
  coverage: report.coverage,
  missing_data: report.missing_data,
  steps: (report.procedure_route?.steps ?? []).map(stepView),
  documents: reviewedDocuments(documents).map(documentView),
  sources: report.sources.map(sourceView),
});
