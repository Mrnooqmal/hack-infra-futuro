import type { Report, Settlement, Source } from '@hif/contracts';
import rulesConfig from '../../../../config/rules.json' with { type: 'json' };
import templatesConfig from '../../../../config/procedure-templates.json' with { type: 'json' };
import checklistsConfig from '../../../../config/document-checklists.json' with { type: 'json' };
import type { DocumentArticleRef } from '../services/document-articles.ts';
import type { LegalArticleRef } from '../services/ley-chile-articles.ts';

type ProcedureRoute = NonNullable<Report['procedure_route']>;
export type TemplateId = ProcedureRoute['template_id'];
export type ProcedureStep = ProcedureRoute['steps'][number];
export type ReviewStatus = 'pending' | 'confirmed';

export interface StepDefinition {
  title: string;
  requirement: string;
  responsible: string;
  legal_basis_search: { norm: string; topic: string } | null;
  legal_basis_status: ReviewStatus;
  legal_basis_source_ids: string[];
  legal_term_status: ReviewStatus;
  legal_term_days: number | null;
}

export interface RiskRule {
  step_keys: string[];
  at_risk_levels: string[];
}

export interface ProcedureTemplatesConfig {
  version: string;
  norm_searches: Record<string, string>;
  legal_articles_retrieved_at: string;
  legal_articles: Record<string, LegalArticleRef>;
  document_articles: Record<string, DocumentArticleRef>;
  steps: Record<string, StepDefinition>;
  risk_rule: RiskRule;
  templates: Record<TemplateId, string[]>;
  sources: Source[];
}

export const procedureTemplates = templatesConfig as ProcedureTemplatesConfig;

export type ExpectedDocument = NonNullable<ProcedureStep['expected_documents']>[number];

interface ChecklistStepLinks {
  title: string;
  step_ids: string[];
}

export const expectedDocumentsByStep = (
  checklists: Record<string, ChecklistStepLinks>,
): Map<string, ExpectedDocument[]> => {
  const index = new Map<string, ExpectedDocument[]>();
  Object.entries(checklists).forEach(([checklistId, checklist]) =>
    checklist.step_ids.forEach((stepId) =>
      index.set(stepId, [
        ...(index.get(stepId) ?? []),
        { checklist_id: checklistId, title: checklist.title },
      ]),
    ),
  );
  return index;
};

const EXPECTED_DOCUMENTS = expectedDocumentsByStep(
  checklistsConfig.checklists as Record<string, ChecklistStepLinks>,
);

export const expectedDocumentsFor = (stepId: string): ExpectedDocument[] =>
  EXPECTED_DOCUMENTS.get(stepId) ?? [];

const stepDefinition = (key: string): StepDefinition => {
  const definition = procedureTemplates.steps[key];
  if (!definition) {
    throw new Error(`Unknown procedure step: ${key}`);
  }
  return definition;
};

const toRouteStep = (key: string, index: number): ProcedureStep => {
  const definition = stepDefinition(key);
  return {
    order: index + 1,
    title: definition.title,
    requirement: definition.requirement,
    responsible: definition.responsible,
    legal_term_days: definition.legal_term_days,
    legal_basis_source_ids: definition.legal_basis_source_ids,
    status: 'unknown',
    evidence_source_ids: [],
    expected_documents: expectedDocumentsFor(key),
  };
};

export const buildProcedureRoute = (templateId: TemplateId): ProcedureRoute => ({
  template_id: templateId,
  steps: procedureTemplates.templates[templateId].map(toRouteStep),
});

type Risk = Settlement['risks'][number];

export interface RiskReviewedRoute {
  route: ProcedureRoute;
  lockedStepOrders: number[];
}

const RULED_RISK_TYPES: string[] = [
  ...rulesConfig.risk_rules.blocking_types,
  ...rulesConfig.risk_rules.warning_types,
];

const riskStepOrder = (templateId: TemplateId): number | null => {
  const keys = procedureTemplates.templates[templateId];
  const key = procedureTemplates.risk_rule.step_keys.find((candidate) => keys.includes(candidate));
  return key ? keys.indexOf(key) + 1 : null;
};

const riskEvidence = (risks: Risk[]): string[] => [
  ...new Set(
    risks
      .filter(
        (risk) =>
          RULED_RISK_TYPES.includes(risk.type) &&
          procedureTemplates.risk_rule.at_risk_levels.includes(risk.level),
      )
      .map((risk) => risk.source_id),
  ),
];

export const applyRiskRule = (route: ProcedureRoute, risks: Risk[]): RiskReviewedRoute => {
  const order = riskStepOrder(route.template_id);
  const evidence = riskEvidence(risks);
  if (order === null || evidence.length === 0) {
    return { route, lockedStepOrders: [] };
  }
  return {
    route: {
      ...route,
      steps: route.steps.map((step) =>
        step.order === order
          ? { ...step, status: 'at_risk' as const, evidence_source_ids: evidence }
          : step,
      ),
    },
    lockedStepOrders: [order],
  };
};

export const procedureSources = (route: ProcedureRoute): Source[] => {
  const ids = new Set(route.steps.flatMap((step) => step.legal_basis_source_ids));
  return procedureTemplates.sources.filter((source) => ids.has(source.id));
};
