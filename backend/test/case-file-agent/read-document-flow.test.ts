import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCaseFileAgent, type CaseFileDeps } from '../../src/services/case-file-agent/run-agent';
import { createDocumentReader } from '../../src/integrations/documents/document-reader';
import { checkContract } from '../../src/schemas/contracts';
import { fakeLegalResearch } from './fixtures/fake-legal-research';
import {
  FICTIONAL_ROUTE,
  FICTIONAL_ROUTE_SOURCES,
  ROUTE_BASIS_ID,
} from './fixtures/fictional-route';
import { scriptedModel, toolUse, type ScriptedTurn } from './fixtures/scripted-model';

const REPO = resolve(import.meta.dirname, '../../..');
const SYSTEM_PROMPT = readFileSync(
  resolve(import.meta.dirname, '../../prompts/case-file-agent/system.md'),
  'utf-8',
);
const SOURCES = JSON.parse(
  readFileSync(resolve(REPO, 'data/processed/sources.json'), 'utf-8'),
) as import('@hif/contracts').Source[];

const INPUT = {
  run_id: 'run-ficticio-doc',
  report_id: 'report-ficticio-doc',
  settlement_id: 'cnc2022-5109001',
  land_id: '05109-2184-21',
  case_context: { commune_code: '05109', land_prc_zone: { code: 'V7', max_density_hab_ha: 1734 } },
  route: FICTIONAL_ROUTE,
  known_sources: FICTIONAL_ROUTE_SOURCES,
  available_norms: [],
  available_documents: [
    { slug: 'ordenanza-prc-vina', title: 'Ordenanza del Plan Regulador Comunal de Viña del Mar' },
  ],
};

const CONFIG = {
  reportModel: 'claude-opus-5-5',
  effort: 'medium' as const,
  maxToolCalls: 5,
  maxCostUsd: 1,
  maxTokens: 16_000,
};

const MIXED_QUERY = 'zona V7 usos de suelo densidad y áreas de riesgo remoción en masa';

const turns = (consulta: string): ScriptedTurn[] => [
  {
    content: [
      { type: 'text', text: 'Reviso la densidad de la zona V7 contra la ordenanza cargada.' },
      toolUse('t1', 'leer_documento', { slug: 'ordenanza-prc-vina', consulta }),
    ],
    stop_reason: 'tool_use',
  },
  {
    content: [
      toolUse('t2', 'entregar_ficha', {
        summary: {
          text: 'La densidad de la zona V7 declarada en el terreno coincide con la Tabla 2 de la ordenanza.',
          source_ids: ['uploaded_document:ordenanza-prc-vina'],
        },
        legal_layer: [
          {
            kind: 'norm',
            statement:
              'Para el paso 1, la densidad neta máxima de la zona V7 sale de la Tabla 2 del Artículo 6 de la ordenanza.',
            source_ids: ['uploaded_document:ordenanza-prc-vina'],
          },
        ],
        route_review: [
          { order: 1, status: 'met', evidence_source_ids: [ROUTE_BASIS_ID] },
          { order: 2, status: 'unknown', evidence_source_ids: [] },
        ],
        missing_data: [
          'Certificado de informaciones previas de la DOM de Viña del Mar, para el paso 3.',
        ],
      }),
    ],
    stop_reason: 'tool_use',
  },
  { content: [{ type: 'text', text: 'Entregada.' }], stop_reason: 'end_turn' },
];

describe('leer_documento with the real ordinance', () => {
  it.each(['densidad zona V7', MIXED_QUERY])(
    'reads the V7 density table for "%s" and cites the uploaded_document source',
    async (consulta) => {
      const model = scriptedModel(turns(consulta));
      const deps: CaseFileDeps = {
        client: model.client,
        config: CONFIG,
        systemPrompt: SYSTEM_PROMPT,
        port: {
          ...fakeLegalResearch(),
          readDocument: createDocumentReader({
            documentsDir: resolve(REPO, 'data/documents'),
            sources: SOURCES,
          }),
        },
        now: () => new Date('2026-12-05T22:00:00-03:00'),
      };
      const { run, delivery, sources } = await runCaseFileAgent(INPUT, deps);
      expect(run.status).toBe('completed');
      expect(checkContract('agent-run', run)).toEqual({ valid: true, errors: [] });
      expect(sources.map((source) => source.id)).toContain('uploaded_document:ordenanza-prc-vina');
      expect(delivery?.summary.source_ids).toContain('uploaded_document:ordenanza-prc-vina');
      const excerpt =
        sources.find((source) => source.id === 'uploaded_document:ordenanza-prc-vina')?.excerpt ??
        '';
      expect(excerpt).toContain('TABLA 2');
      expect(excerpt).toContain('Sobre 1.000 2,00 1.734 434');
      expect(excerpt).toContain('Se aplica sobre Zonas V7');
      expect(excerpt).toContain('V 7');
      expect(JSON.stringify(model.requests[1]?.messages)).toContain('1.734 434');
    },
  );

  it('answers a second read of the same document with its own passages', async () => {
    const riskRead: ScriptedTurn = {
      content: [
        toolUse('t0', 'leer_documento', {
          slug: 'ordenanza-prc-vina',
          consulta: 'áreas de riesgo remoción en masa incendio quebradas',
        }),
      ],
      stop_reason: 'tool_use',
    };
    const model = scriptedModel([riskRead, ...turns('densidad zona V7')]);
    const { sources } = await runCaseFileAgent(INPUT, {
      client: model.client,
      config: CONFIG,
      systemPrompt: SYSTEM_PROMPT,
      port: {
        ...fakeLegalResearch(),
        readDocument: createDocumentReader({
          documentsDir: resolve(REPO, 'data/documents'),
          sources: SOURCES,
        }),
      },
      now: () => new Date('2026-12-05T22:00:00-03:00'),
    });
    const secondResult = JSON.stringify(model.requests[2]?.messages.at(-1));
    expect(secondResult).toContain('1.734 434');
    const excerpt =
      sources.find((source) => source.id === 'uploaded_document:ordenanza-prc-vina')?.excerpt ?? '';
    expect(excerpt).toContain('1.734 434');
    expect(excerpt).toContain('[Artículo 13] 13.2. Quebradas');
  });
});
