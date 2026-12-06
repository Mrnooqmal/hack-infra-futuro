import type { Report } from '@hif/contracts';
import draftConfig from '../../../config/draft-templates.json' with { type: 'json' };
import { redactNames } from '../../integrations/croma/name-redaction';
import type { DraftFacts } from './draft-facts';
import type { ProcedureRoute } from './tools/deliver-report';

export type Draft = Report['drafts'][number];

export interface DraftGround {
  statement: string;
  source_ids: string[];
}

export interface DraftTemplate {
  kind: Draft['kind'];
  title: string;
  legal_basis_source_ids: string[];
  body: string[];
}

interface DraftTemplatesConfig {
  version: string;
  by_route_template: Record<ProcedureRoute['template_id'], string>;
  texts: { citation: string; missing_facts: string; no_grounds: string };
  fact_labels: Record<string, string>;
  templates: Record<string, DraftTemplate>;
}

interface RenderedLine {
  text: string;
  source_ids: string[];
}

const config = draftConfig as DraftTemplatesConfig;

const PLACEHOLDER = /\{\{(\w+)\}\}/g;
const LEGAL_BASIS = 'legal_basis';
const GROUNDS_LINE = '{{grounds}}';

export const draftTemplateFor = (route: ProcedureRoute | null): DraftTemplate | null => {
  const key = route && config.by_route_template[route.template_id];
  return (key && config.templates[key]) || null;
};

const withCitation = (text: string, ids: string[]): string =>
  ids.length > 0 ? `${text} ${config.texts.citation.replace('{ids}', ids.join(', '))}` : text;

const renderLine = (line: string, template: DraftTemplate, facts: DraftFacts): RenderedLine => {
  const names = [...line.matchAll(PLACEHOLDER)].map(([, name]) => name ?? '');
  const missing = names.filter((name) => name !== LEGAL_BASIS && !facts[name]);
  if (missing.length > 0) {
    const labels = missing.map((name) => config.fact_labels[name] ?? name).join('; ');
    return { text: config.texts.missing_facts.replace('{labels}', labels), source_ids: [] };
  }
  const ids = names.flatMap((name) =>
    name === LEGAL_BASIS ? template.legal_basis_source_ids : [facts[name]?.source_id ?? ''],
  );
  const text = line
    .replace(PLACEHOLDER, (_match, name: string) => facts[name]?.value ?? '')
    .trimEnd();
  return { text, source_ids: [...new Set(ids)] };
};

const renderGrounds = (grounds: DraftGround[]): RenderedLine[] =>
  grounds.length > 0
    ? grounds.map((ground) => ({
        text: `- ${redactNames(ground.statement.trim(), [])}`,
        source_ids: [...new Set(ground.source_ids)],
      }))
    : [{ text: config.texts.no_grounds, source_ids: [] }];

export const prepareDraft = (
  template: DraftTemplate,
  reportId: string,
  facts: DraftFacts,
  grounds: DraftGround[],
): Draft => {
  const lines = template.body.flatMap((line) =>
    line.trim() === GROUNDS_LINE ? renderGrounds(grounds) : [renderLine(line, template, facts)],
  );
  return {
    id: `${reportId}:${template.kind}`,
    kind: template.kind,
    title: template.title,
    body: lines.map((line) => withCitation(line.text, line.source_ids)).join('\n'),
    source_ids: [...new Set(lines.flatMap((line) => line.source_ids))],
    status: 'draft',
  };
};
