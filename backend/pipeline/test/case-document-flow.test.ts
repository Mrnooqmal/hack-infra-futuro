import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { CASE_DOCUMENT_CONTENT_TYPES } from '../../src/constants/case-documents.ts';
import { createDocumentReaderFrom } from '../../src/integrations/documents/document-reader.ts';
import { extractDocument } from '../../src/services/case-documents/extract-document.ts';
import type { LegalResearchPort } from '../../src/services/case-file-agent/legal-research-port.ts';
import { runCaseFileAgent } from '../../src/services/case-file-agent/run-agent.ts';
import {
  scriptedModel,
  toolUse,
  type ScriptedTurn,
} from '../../test/case-file-agent/fixtures/scripted-model.ts';
import { buildProcedureRoute, procedureSources } from '../src/sources/procedure-templates.ts';

const CIP_SLUG = 'cnc2022-0000001-cip-ficticio';
const CIP_ID = `uploaded_document:${CIP_SLUG}`;
const CIP_PDF = resolve(import.meta.dirname, '../../test/case-documents/fixtures/cip-ficticio.pdf');
const CIP_STEP_TITLE = 'Obtener el certificado de informaciones previas con uso residencial';

const route = buildProcedureRoute('fiscal_residential');
const cipOrder = route.steps.find((step) => step.title === CIP_STEP_TITLE)?.order ?? -1;

const cipSource: Source = {
  id: CIP_ID,
  type: 'uploaded_document',
  title: 'Certificado de informaciones previas (documento ficticio de demostración)',
  url: null,
  reference: 'cip-ficticio',
  excerpt: null,
  data_date: null,
  retrieved_at: '2026-12-06T05:00:00.000Z',
};

const cipText = async (): Promise<string> =>
  (
    await extractDocument(
      {
        bytes: new Uint8Array(readFileSync(CIP_PDF)),
        contentType: CASE_DOCUMENT_CONTENT_TYPES.pdf,
      },
      { maxBytes: 10_000_000, readScannedPdf: async () => '' },
    )
  ).text;

const port = (text: string): LegalResearchPort => ({
  searchDictamenes: async () => [],
  searchRulings: async () => [],
  readArticle: async () => {
    throw new Error('sin artículos');
  },
  readDocument: createDocumentReaderFrom({ loadText: async () => text, sources: [cipSource] }),
});

const reviewWithCip = (status: 'met' | 'unknown', evidence: string[]) =>
  route.steps.map((step) =>
    step.order === cipOrder
      ? { order: step.order, status, evidence_source_ids: evidence }
      : { order: step.order, status: 'unknown', evidence_source_ids: [] },
  );

const deliver = (id: string, status: 'met' | 'unknown', evidence: string[]): ScriptedTurn => ({
  content: [
    toolUse(id, 'entregar_ficha', {
      summary: {
        text: 'El CIP ficticio confirma la zona V 7 con uso residencial.',
        source_ids: evidence.length > 0 ? evidence : (route.steps[0]?.legal_basis_source_ids ?? []),
      },
      legal_layer: [],
      route_review: reviewWithCip(status, evidence),
      missing_data: [],
    }),
  ],
  stop_reason: 'tool_use',
});

const readCip: ScriptedTurn = {
  content: [
    toolUse('r1', 'leer_documento', {
      slug: CIP_SLUG,
      consulta: 'zona V7 usos de suelo residencial densidad',
    }),
  ],
  stop_reason: 'tool_use',
};

const run = async (turns: ScriptedTurn[], text: string, documents: Source[]) => {
  const model = scriptedModel(turns);
  const result = await runCaseFileAgent(
    {
      run_id: 'run-ficticio-cip',
      report_id: 'report-ficticio-cip',
      settlement_id: 'cnc2022-0000001',
      land_id: '05109-9999-1',
      case_context: {},
      route,
      known_sources: procedureSources(route),
      available_norms: [],
      available_documents: documents.map((source) => ({ slug: CIP_SLUG, title: source.title })),
    },
    {
      client: model.client,
      config: {
        reportModel: 'claude-opus-5-5',
        effort: 'medium',
        maxToolCalls: 3,
        maxCostUsd: 1,
        maxTokens: 16_000,
      },
      systemPrompt: 'prompt ficticio',
      port: port(text),
      now: () => new Date('2026-12-06T05:00:00.000Z'),
    },
  );
  return { model, result };
};

const cipStep = (steps: Array<{ order: number; status: string; evidence_source_ids: string[] }>) =>
  steps.find((step) => step.order === cipOrder);

describe('case document in the agent run', () => {
  it('moves the CIP step from unknown to met when the agent reads and cites the CIP', async () => {
    expect(cipOrder).toBeGreaterThan(0);
    const text = await cipText();

    const before = await run([deliver('d0', 'unknown', [])], text, []);
    expect(cipStep(before.result.delivery?.procedure_route?.steps ?? [])?.status).toBe('unknown');

    const after = await run([readCip, deliver('d1', 'met', [CIP_ID])], text, [cipSource]);
    const passages = JSON.stringify(after.model.requests[1]?.messages.at(-1)?.content);
    expect(passages).toContain('Zona V 7');
    expect(passages).toContain('Residencial');
    expect(after.result.run.status).toBe('completed');
    expect(cipStep(after.result.delivery?.procedure_route?.steps ?? [])).toMatchObject({
      status: 'met',
      evidence_source_ids: [CIP_ID],
    });
    expect(after.result.delivery?.sources.map((source) => source.id)).toContain(CIP_ID);
  });

  it('rejects citing the CIP when the agent did not read it in the run', async () => {
    const text = await cipText();
    const { model } = await run(
      [deliver('d1', 'met', [CIP_ID]), deliver('d2', 'unknown', [])],
      text,
      [cipSource],
    );
    expect(JSON.stringify(model.requests[1]?.messages.at(-1)?.content)).toContain(CIP_ID);
  });
});
