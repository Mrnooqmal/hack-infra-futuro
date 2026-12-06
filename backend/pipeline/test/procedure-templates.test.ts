import { describe, expect, it } from 'vitest';
import { contractErrors } from '../src/schemas/contracts.ts';
import {
  buildProcedureRoute,
  procedureTemplates,
  type TemplateId,
} from '../src/sources/procedure-templates.ts';

const TEMPLATE_IDS: TemplateId[] = [
  'fiscal_residential',
  'fiscal_non_residential',
  'stay_fiscal',
  'stay_unknown_ownership',
];
const LEY_CHILE_ID = /^ley_chile:\d+:art[0-9a-z_]+$/;
const ROUTE_SCHEMA = 'report.schema.json#/properties/procedure_route';
const SOURCE_SCHEMA = 'source.schema.json';

const stepEntries = Object.entries(procedureTemplates.steps);
const sourceIds = new Set(procedureTemplates.sources.map((source) => source.id));

describe('procedure templates', () => {
  it('defines exactly the four contract templates', () => {
    expect(Object.keys(procedureTemplates.templates).sort()).toEqual([...TEMPLATE_IDS].sort());
  });

  it.each(TEMPLATE_IDS)('builds a contract-valid route for %s', (templateId) => {
    const route = buildProcedureRoute(templateId);
    expect(contractErrors(ROUTE_SCHEMA, route)).toEqual([]);
    expect(route.steps.map((step) => step.order)).toEqual(route.steps.map((_, i) => i + 1));
  });

  it.each(stepEntries)('step %s has a legal basis or is marked pending', (_, step) => {
    if (step.legal_basis_status === 'confirmed') {
      expect(step.legal_basis_source_ids.length).toBeGreaterThan(0);
    } else {
      expect(step.legal_basis_source_ids).toEqual([]);
    }
  });

  it.each(stepEntries)('step %s cites only known Ley Chile articles', (_, step) => {
    step.legal_basis_source_ids.forEach((id) => {
      expect(id).toMatch(LEY_CHILE_ID);
      expect(sourceIds.has(id)).toBe(true);
    });
  });

  it.each(stepEntries)('step %s has a legal term only once confirmed', (_, step) => {
    if (step.legal_term_status === 'pending') {
      expect(step.legal_term_days).toBeNull();
    }
  });

  it('keeps every source valid and with an excerpt', () => {
    procedureTemplates.sources.forEach((source) => {
      expect(contractErrors(SOURCE_SCHEMA, source)).toEqual([]);
      expect(source.excerpt).toBeTruthy();
    });
  });
});
