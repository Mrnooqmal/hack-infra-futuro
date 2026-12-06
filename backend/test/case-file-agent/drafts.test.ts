import { describe, expect, it } from 'vitest';
import { draftTemplateFor, prepareDraft } from '../../src/services/case-file-agent/drafts';
import type { ProcedureRoute } from '../../src/services/case-file-agent/tools/deliver-report';

const route = (templateId: ProcedureRoute['template_id']): ProcedureRoute => ({
  template_id: templateId,
  steps: [],
});

const LAND_FACTS = {
  settlement_commune: { value: 'Viña del Mar', source_id: 'minvu_catastro:cnc2022-0000001' },
  settlement_households: { value: '88', source_id: 'minvu_catastro:cnc2022-0000001' },
  land_rol: { value: '9999-1', source_id: 'sii_mapas:05109-9999-1' },
  land_commune: { value: 'Viña del Mar', source_id: 'bienes_nacionales:05109-9999-1' },
  land_fiscal: { value: 'sí', source_id: 'bienes_nacionales:05109-9999-1' },
  land_zone: { value: 'V7', source_id: 'prc:05109:V7' },
};

const GROUND = {
  statement: 'El art. 14 permite al MINVU pedir la transferencia de terrenos fiscales aptos.',
  source_ids: ['ley_chile:1176603:art14'],
};

const citedLines = (body: string): string[] =>
  body.split('\n').filter((line) => line.includes('[Fuentes:'));

describe('drafts', () => {
  it('picks the transfer request for relocation and the DOM request for stay', () => {
    expect(draftTemplateFor(route('fiscal_residential'))?.kind).toBe('bbnn_destination_request');
    expect(draftTemplateFor(route('fiscal_non_residential'))?.kind).toBe(
      'bbnn_destination_request',
    );
    expect(draftTemplateFor(route('stay_fiscal'))?.kind).toBe('dom_inquiry');
    expect(draftTemplateFor(route('stay_unknown_ownership'))?.kind).toBe('dom_inquiry');
    expect(draftTemplateFor(null)).toBeNull();
  });

  it('fills the transfer request with sourced facts, legal basis and grounds', () => {
    const template = draftTemplateFor(route('fiscal_residential'));
    if (!template) throw new Error('missing template');
    const draft = prepareDraft(template, 'report-ficticio', LAND_FACTS, [GROUND]);

    expect(draft).toMatchObject({
      id: 'report-ficticio:bbnn_destination_request',
      status: 'draft',
    });
    expect(draft.body).toContain('rol 9999-1');
    expect(draft.body).toContain('tiene 88 hogares');
    expect(draft.body).not.toContain('{{');
    expect(draft.source_ids).toEqual(
      expect.arrayContaining([
        'ley_chile:1176603:art14',
        'ley_chile:1176603:artcuarto',
        'sii_mapas:05109-9999-1',
        'bienes_nacionales:05109-9999-1',
        'prc:05109:V7',
        'minvu_catastro:cnc2022-0000001',
      ]),
    );
  });

  it('cites a source on every line that states a case fact or a ground', () => {
    const template = draftTemplateFor(route('fiscal_residential'));
    if (!template) throw new Error('missing template');
    const draft = prepareDraft(template, 'report-ficticio', LAND_FACTS, [GROUND]);
    const factLines = draft.body
      .split('\n')
      .filter((line) => /9999-1|88 hogares|V7|art\. 14/.test(line));
    expect(factLines.length).toBeGreaterThan(0);
    expect(factLines.every((line) => line.includes('[Fuentes:'))).toBe(true);
    expect(citedLines(draft.body).length).toBeGreaterThanOrEqual(factLines.length);
  });

  it('states the engine coverage in the transfer request with its sources', () => {
    const template = draftTemplateFor(route('fiscal_residential'));
    if (!template) throw new Error('missing template');
    const draft = prepareDraft(
      template,
      'report-ficticio',
      {
        ...LAND_FACTS,
        coverage_households: { value: '88', source_id: 'minvu_catastro:cnc2022-0000001' },
        coverage_covered: { value: '68', source_id: 'prc:05109:V7' },
        coverage_missing: { value: '20', source_id: 'minvu_catastro:cnc2022-0000001' },
      },
      [],
    );
    expect(draft.body).toContain(
      'cubren 68 de 88 hogares; 20 quedan sin solución. [Fuentes: prc:05109:V7, minvu_catastro:cnc2022-0000001]',
    );
  });

  it('asks the signer to complete a fact without a source instead of stating it', () => {
    const template = draftTemplateFor(route('stay_fiscal'));
    if (!template) throw new Error('missing template');
    const draft = prepareDraft(
      template,
      'report-ficticio',
      { settlement_commune: LAND_FACTS.settlement_commune },
      [],
    );
    expect(draft.body).toContain('[Completar: zona del Plan Regulador Comunal');
    expect(draft.body).toContain('[Completar: hogares del campamento]');
    expect(draft.body).toContain('Sin fundamentos adicionales del agente.');
    expect(draft.source_ids).toContain('uploaded_document:oguc-art1.4.4');
  });

  it('redacts honorifics and RUT that a ground could carry', () => {
    const template = draftTemplateFor(route('stay_fiscal'));
    if (!template) throw new Error('missing template');
    const draft = prepareDraft(template, 'report-ficticio', {}, [
      {
        statement: 'Según don Juan Pérez, RUT 11.111.111-1, el predio es fiscal.',
        source_ids: ['x'],
      },
    ]);
    expect(draft.body).not.toContain('Juan Pérez');
    expect(draft.body).not.toContain('11.111.111-1');
  });
});
