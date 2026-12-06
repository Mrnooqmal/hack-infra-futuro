import type { Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { CASE_ASSISTANT_LIMITS } from '../../src/constants/case-assistant';
import { caseContext } from '../../src/services/case-assistant/case-context';
import { baseReport } from '../report-updates/fixtures';

const ZONE_SOURCE_ID = 'prc:05109:EE-2';

const zoneExcerpt = (): string =>
  `${'Usos permitidos: Residencial (Hotel). '.repeat(8)}Usos prohibidos: en especial vivienda.`;

const reportWithCriteria = (): Report => {
  const report = baseReport();
  return {
    ...report,
    land_id: '05109-2223-21',
    recommendation: 'relocate',
    criteria: [
      {
        key: 'residential_allowed',
        label: 'Uso residencial permitido en la zona',
        value: false,
        passes: false,
        source_ids: [ZONE_SOURCE_ID],
      },
      {
        key: 'risk_tsunami',
        label: 'Riesgo de tsunami',
        value: 'none',
        passes: true,
        source_ids: ['senapred:tsunami'],
      },
    ],
    sources: [
      ...report.sources,
      {
        id: ZONE_SOURCE_ID,
        type: 'prc',
        title: 'Zona EE-2',
        url: null,
        reference: null,
        excerpt: zoneExcerpt(),
        data_date: null,
        retrieved_at: '2026-12-06T10:00:00.000Z',
      },
    ],
  };
};

describe('case assistant context', () => {
  it('keeps the settlement apart from the proposed land', () => {
    const context = caseContext(reportWithCriteria(), []);
    expect(context.campamento.recommendation).toBe('relocate');
    expect(context.terreno_propuesto).toEqual({ land_id: '05109-2223-21' });
    expect(context).not.toHaveProperty('recommendation');
  });

  it('gives the engine criteria of the settlement with their level, result and sources', () => {
    const { criteria } = caseContext(reportWithCriteria(), []).campamento;
    expect(criteria).toEqual([
      {
        key: 'residential_allowed',
        label: 'Uso residencial permitido en la zona',
        value: false,
        passes: false,
        source_ids: [ZONE_SOURCE_ID],
      },
      {
        key: 'risk_tsunami',
        label: 'Riesgo de tsunami',
        value: 'none',
        passes: true,
        source_ids: ['senapred:tsunami'],
      },
    ]);
  });

  it('does not cut a zone excerpt before it says what is forbidden', () => {
    const zone = caseContext(reportWithCriteria(), []).sources.find(
      (source) => source.id === ZONE_SOURCE_ID,
    );
    expect(zoneExcerpt().length).toBeGreaterThan(280);
    expect(zoneExcerpt().length).toBeLessThanOrEqual(CASE_ASSISTANT_LIMITS.sourceExcerptChars);
    expect(zone?.excerpt).toContain('en especial vivienda');
  });

  it('still bounds a very long excerpt', () => {
    const report = reportWithCriteria();
    const long = {
      ...report,
      sources: report.sources.map((source) =>
        source.id === ZONE_SOURCE_ID ? { ...source, excerpt: 'x'.repeat(5_000) } : source,
      ),
    };
    const zone = caseContext(long, []).sources.find((source) => source.id === ZONE_SOURCE_ID);
    expect(zone?.excerpt).toHaveLength(CASE_ASSISTANT_LIMITS.sourceExcerptChars);
  });

  it('counts open steps and missing data in code, so the model does not recount', () => {
    const report = reportWithCriteria();
    const open = (report.procedure_route?.steps ?? []).filter(
      (step) => step.status === 'missing' || step.status === 'unknown',
    ).length;
    expect(caseContext(report, []).conteos).toEqual({
      tramites_pendientes: open,
      datos_por_conseguir: report.missing_data.length,
    });
  });

  it('sends no proposed land when the report has none', () => {
    const report: Report = { ...reportWithCriteria(), land_id: null };
    expect(caseContext(report, []).terreno_propuesto).toBeNull();
  });

  it('copes with a report without criteria and without a route', () => {
    const report: Report = { ...reportWithCriteria(), criteria: [], procedure_route: null };
    const context = caseContext(report, []);
    expect(context.campamento.criteria).toEqual([]);
    expect(context.steps).toEqual([]);
    expect(context.conteos.tramites_pendientes).toBe(0);
  });

  it('passes only simple criterion values and bounds long text', () => {
    const report = reportWithCriteria();
    const criterion = { key: 'k', label: 'Criterio', passes: true, source_ids: [] };
    const odd = {
      ...report,
      criteria: [
        { ...criterion, value: { nested: 'objeto' } },
        { ...criterion, value: 'x'.repeat(500) },
        { ...criterion, value: 4.5 },
      ],
    };
    const values = caseContext(odd, []).campamento.criteria.map((criterion) => criterion.value);
    expect(values[0]).toBeNull();
    expect(values[1]).toHaveLength(CASE_ASSISTANT_LIMITS.criterionValueChars);
    expect(values[2]).toBe(4.5);
  });
});
