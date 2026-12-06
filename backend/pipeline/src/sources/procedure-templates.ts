import type { Report, Source } from '@hif/contracts';
import templatesConfig from '../../../../config/procedure-templates.json' with { type: 'json' };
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

export interface ProcedureTemplatesConfig {
  version: string;
  norm_searches: Record<string, string>;
  legal_articles_retrieved_at: string;
  legal_articles: Record<string, LegalArticleRef>;
  document_articles: Record<string, DocumentArticleRef>;
  steps: Record<string, StepDefinition>;
  templates: Record<TemplateId, string[]>;
  sources: Source[];
}

export const procedureTemplates = templatesConfig as ProcedureTemplatesConfig;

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
  };
};

export const buildProcedureRoute = (templateId: TemplateId): ProcedureRoute => ({
  template_id: templateId,
  steps: procedureTemplates.templates[templateId].map(toRouteStep),
});

export const procedureSources = (route: ProcedureRoute): Source[] => {
  const ids = new Set(route.steps.flatMap((step) => step.legal_basis_source_ids));
  return procedureTemplates.sources.filter((source) => ids.has(source.id));
};
