import { NoSuchKey } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import { loadReportWorkerConfig } from '../../src/config/report-worker';
import { loadReportsApiConfig } from '../../src/config/reports-api';
import { createCromaQuery } from '../../src/integrations/croma-http/croma-query';
import { createS3ObjectStore } from '../../src/repositories/object-store';
import { createPublishedData } from '../../src/repositories/published-data-repository';
import { createPublishedCaseDataSource } from '../../src/services/report-worker/case-data';
import { fictionalCase } from './fixtures/case-data';

const API_ENV = {
  REPORTS_TABLE_NAME: 'tabla',
  REPORTS_SETTLEMENT_INDEX_NAME: 'indice',
  REPORTS_QUERY_PAGE_SIZE: '50',
  ARTIFACTS_BUCKET_NAME: 'bucket',
  REPORTS_PREFIX: 'reports/',
  AGENT_RUNS_PREFIX: 'reports/agent-runs/',
  STEP_CONFIRMATIONS_PREFIX: 'reports/step-confirmations/',
  REPORT_QUEUE_URL: 'cola',
  REPORT_RUN_STALE_SECONDS: '900',
  REPORT_STALE_MARGIN_SECONDS: '60',
  REPORT_PENDING_REQUEUE_SECONDS: '120',
};

const WORKER_ENV = {
  REPORTS_TABLE_NAME: 'tabla',
  ARTIFACTS_BUCKET_NAME: 'bucket',
  REPORTS_PREFIX: 'reports/',
  AGENT_RUNS_PREFIX: 'reports/agent-runs/',
  STEP_CONFIRMATIONS_PREFIX: 'reports/step-confirmations/',
  PUBLISHED_DATA_BUCKET_NAME: 'publicado',
  PUBLISHED_DATA_PREFIX: 'data/',
  REPORT_RUN_STALE_SECONDS: '900',
  REPORT_BUSY_MAX_RECEIVES: '3',
  CROMA_BASE_URL: 'https://croma.invalido',
  CROMA_API_KEY_PARAMETER_NAME: '/parametro',
  LEY_CHILE_CACHE_DIR: 'cache',
  CASE_FILE_PROMPT_PATH: 'prompt.md',
  ANTHROPIC_MODEL_REPORT: 'modelo-a',
  ANTHROPIC_MODEL_EXTRACT: 'modelo-b',
  ANTHROPIC_API_KEY_PARAMETER_NAME: '/llave',
  ANTHROPIC_BASE_URL: 'https://anthropic.invalido',
  AGENT_EFFORT: 'medium',
  AGENT_MAX_TOOL_CALLS: '8',
  AGENT_MAX_COST_USD: '1.5',
  AGENT_MAX_TOKENS: '16000',
};

describe('configuration', () => {
  it('loads the api configuration', () => {
    expect(loadReportsApiConfig(API_ENV)).toMatchObject({
      queryPageSize: 50,
      reportQueueUrl: 'cola',
      pendingRequeueSeconds: 120,
      stepConfirmationsPrefix: 'reports/step-confirmations/',
    });
  });

  it('names every missing api variable', () => {
    expect(() => loadReportsApiConfig({})).toThrow(/REPORT_QUEUE_URL.*|REPORTS_TABLE_NAME/);
  });

  it('loads the worker configuration with the agent limits', () => {
    const settings = loadReportWorkerConfig(WORKER_ENV);
    expect(settings.runStaleSeconds).toBe(900);
    expect(settings.stepConfirmationsPrefix).toBe('reports/step-confirmations/');
    expect(settings.agent).toMatchObject({ maxToolCalls: 8, maxCostUsd: 1.5 });
  });

  it('refuses a worker without the Croma secret name or with a bad stale value', () => {
    const incomplete: Record<string, string> = { ...WORKER_ENV };
    delete incomplete.CROMA_API_KEY_PARAMETER_NAME;
    expect(() => loadReportWorkerConfig(incomplete)).toThrow('CROMA_API_KEY_PARAMETER_NAME');
    expect(() => loadReportWorkerConfig({ ...WORKER_ENV, REPORT_RUN_STALE_SECONDS: '0' })).toThrow(
      'REPORT_RUN_STALE_SECONDS',
    );
  });
});

describe('object store', () => {
  it('answers null for a missing key and rethrows other errors', async () => {
    const missing = createS3ObjectStore({
      client: {
        send: async () => {
          throw new NoSuchKey({ message: 'no existe', $metadata: {} });
        },
      } as never,
      bucket: 'b',
    });
    expect(await missing.getJson('k')).toBeNull();
    const broken = createS3ObjectStore({
      client: {
        send: async () => {
          throw new Error('acceso denegado');
        },
      } as never,
      bucket: 'b',
    });
    await expect(broken.getJson('k')).rejects.toThrow('acceso denegado');
  });
});

describe('published case data', () => {
  const data = fictionalCase();
  const files: Record<string, unknown> = {
    'data/settlements.geojson': { features: [{ properties: data.settlement }] },
    'data/lands.geojson': { features: [{ properties: data.land }] },
    'data/evaluations.json': [data.evaluation],
    'data/sources.json': data.sources,
  };
  const source = (overrides: Record<string, unknown> = {}) =>
    createPublishedCaseDataSource({
      published: createPublishedData({
        store: {
          getJson: async (key) => ({ ...files, ...overrides })[key] ?? null,
          putJson: async () => undefined,
        },
        prefix: 'data/',
      }),
      listNorms: async () => [{ norm_id: '1', title: 'Norma' }],
      documents: [{ slug: 'lguc', title: 'Ley General de Urbanismo y Construcciones' }],
      listCaseDocuments: async () => [],
      loadCaseDocumentTexts: async () => [],
    });

  it('loads the settlement, land, evaluation and sources by id', async () => {
    const loaded = await source().load(data.settlement.id, data.land?.id ?? null);
    expect(loaded.settlement.id).toBe(data.settlement.id);
    expect(loaded.land?.id).toBe(data.land?.id);
    expect(loaded.evaluation.settlement_id).toBe(data.settlement.id);
    expect(loaded.norms).toHaveLength(1);
  });

  it('fails with the case error when the settlement or the land is not published', async () => {
    await expect(source().load('cnc2022-inexistente', null)).rejects.toMatchObject({
      definition: { code: 'case_not_found' },
    });
    await expect(source().load(data.settlement.id, 'terreno-inexistente')).rejects.toMatchObject({
      definition: { code: 'case_not_found' },
    });
  });

  it('fails when a published file is missing', async () => {
    await expect(
      source({ 'data/evaluations.json': undefined }).load(data.settlement.id, null),
    ).rejects.toThrow('evaluations.json');
  });
});

describe('croma query', () => {
  const reply = (status: number, body: object = {}) =>
    new Response(JSON.stringify(body), { status });

  it('sends the key as a bearer token and returns the status and body', async () => {
    const fetchMock = vi.fn(async () => reply(200, { data: 1 }));
    const query = createCromaQuery({
      baseUrl: 'https://croma.invalido',
      apiKey: 'llave-ficticia',
      fetch: fetchMock as never,
    });
    expect(await query('/ruta', { query: 'x' })).toEqual({ status: 200, cuerpo: { data: 1 } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://croma.invalido/ruta');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer llave-ficticia');
  });

  it('retries throttled and server errors with growing waits and then gives up', async () => {
    const waits: number[] = [];
    const sleep = async (ms: number): Promise<void> => {
      waits.push(ms);
    };
    const fetchMock = vi.fn(async () => reply(429));
    const query = createCromaQuery({
      baseUrl: 'https://croma.invalido',
      apiKey: 'k',
      fetch: fetchMock as never,
      sleep,
    });
    expect((await query('/ruta', {})).status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([500, 1000]);
  });

  it('does not retry client errors', async () => {
    const fetchMock = vi.fn(async () => reply(404));
    const query = createCromaQuery({
      baseUrl: 'https://croma.invalido',
      apiKey: 'k',
      fetch: fetchMock as never,
    });
    await query('/ruta', {});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
