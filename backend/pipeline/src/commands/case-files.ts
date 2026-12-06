import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Evaluation, Land, Settlement, Source } from '@hif/contracts';
import { getConfig, getRepoRoot } from '../config/index.ts';
import { CACHE_DIR, configPath, dataPath } from '../constants/paths.ts';
import { DOCUMENTS_DIR } from '../constants/documents.ts';
import { EVALUATIONS_OUTPUT } from '../constants/engine.ts';
import { LANDS_OUTPUT, SETTLEMENTS_OUTPUT, SOURCES_OUTPUT } from '../constants/sources.ts';
import {
  WITH_CASE_DOCUMENTS_FLAG,
  AGENT_RUN_ID_PREFIX,
  AGENT_RUNS_SUBDIR,
  CASE_FILE_DELIVERIES_SUBDIR,
  CASE_FILE_DEMO_CONFIG,
  CASE_FILE_SYSTEM_PROMPT,
  DEMO_CIP_AFTER_DIR,
  PROCESSED_DIR,
  REPORT_ID_PREFIX,
} from '../constants/case-files.ts';
import { queryCroma } from '../integrations/croma/client.ts';
import { loadCaseDocuments, type CaseDocuments } from '../services/case-documents.ts';
import { documentSlug, readableDocumentSources } from '../services/readable-documents.ts';
import { upsertSources } from '../services/source-registry.ts';
import { cleanDocumentPath, legalDocuments } from '../sources/legal-documents.ts';
import {
  applyRiskRule,
  buildProcedureRoute,
  procedureSources,
  type TemplateId,
} from '../sources/procedure-templates.ts';
import { loadAgentConfig } from '../../../src/config/agent.ts';
import { loadDocumentChecklists } from '../../../src/config/document-checklists.ts';
import { MAX_RESULTS_PER_SEARCH } from '../../../src/constants/case-file-agent.ts';
import { createAnthropicClient } from '../../../src/integrations/anthropic/client.ts';
import { createCromaLegalResearch } from '../../../src/integrations/croma/legal-research.ts';
import { listCachedNorms } from '../../../src/integrations/croma/ley-chile-cache.ts';
import { createScannedPdfReader } from '../../../src/integrations/anthropic/scanned-pdf-reader.ts';
import { createDocumentReaderFrom } from '../../../src/integrations/documents/document-reader.ts';
import { buildCaseInput } from '../../../src/services/case-file-agent/case-input.ts';
import type { LegalResearchPort } from '../../../src/services/case-file-agent/legal-research-port.ts';
import {
  runCaseFileAgent,
  type CaseFileDeps,
} from '../../../src/services/case-file-agent/run-agent.ts';

interface DemoCase {
  settlement_id: string;
  land_id: string | null;
  template_id: TemplateId;
}

interface FeatureFile<Properties> {
  features: Array<{ properties: Properties }>;
}

const readJson = <Value>(path: string): Value => JSON.parse(readFileSync(path, 'utf-8')) as Value;

const writeJson = (path: string, value: unknown): void =>
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

const byId = <Item extends { id: string }>(items: Item[]): Map<string, Item> =>
  new Map(items.map((item) => [item.id, item]));

const featureProperties = <Properties>(output: readonly string[]): Properties[] =>
  readJson<FeatureFile<Properties>>(dataPath(...output)).features.map(
    (feature) => feature.properties,
  );

const required = <Item>(item: Item | undefined, label: string): Item => {
  if (!item) {
    throw new Error(`Missing ${label}`);
  }
  return item;
};

const compactTimestamp = (date: Date): string => date.toISOString().replace(/[-:.]/g, '');

const cacheDir = (): string => dataPath(...CACHE_DIR);

const NO_CASE_DOCUMENTS: CaseDocuments = { sources: [], texts: new Map(), documents: [] };

const legalResearchPort = (
  sources: Source[],
  caseDocuments: CaseDocuments = NO_CASE_DOCUMENTS,
): LegalResearchPort => ({
  ...createCromaLegalResearch({
    query: queryCroma,
    perPage: MAX_RESULTS_PER_SEARCH,
    leyChileCacheDir: cacheDir(),
  }),
  readDocument: createDocumentReaderFrom({
    loadText: async (slug) =>
      caseDocuments.texts.get(slug) ??
      readFile(join(dataPath(...DOCUMENTS_DIR), `${slug}.md`), 'utf-8'),
    sources: [...sources, ...caseDocuments.sources],
  }),
});

const documentSources = (known: Source[]): Source[] =>
  readableDocumentSources(legalDocuments(), known, (slug) => existsSync(cleanDocumentPath(slug)));

const availableDocuments = (documents: Source[]) =>
  documents.map((source) => ({ slug: documentSlug(source), title: source.title }));

interface OutputDirs {
  agentRuns: string;
  deliveries: string;
  updatesSources: boolean;
}

const outputDirs = (withCaseDocuments: boolean): OutputDirs => {
  const root = withCaseDocuments ? DEMO_CIP_AFTER_DIR : PROCESSED_DIR;
  return {
    agentRuns: dataPath(...root, AGENT_RUNS_SUBDIR),
    deliveries: dataPath(...root, CASE_FILE_DELIVERIES_SUBDIR),
    updatesSources: !withCaseDocuments,
  };
};

const newSources = (incoming: Source[]): Source[] => {
  const existing = new Set(readJson<Source[]>(dataPath(...SOURCES_OUTPUT)).map((s) => s.id));
  return incoming.filter((source) => !existing.has(source.id));
};

type ReadScannedPdf = (bytes: Uint8Array) => Promise<string>;

const runDemoCase = async (
  demoCase: DemoCase,
  deps: CaseFileDeps,
  readScannedPdf: ReadScannedPdf | null,
): Promise<void> => {
  const output = outputDirs(readScannedPdf !== null);
  const settlements = byId(featureProperties<Settlement>(SETTLEMENTS_OUTPUT));
  const lands = byId(featureProperties<Land>(LANDS_OUTPUT));
  const sources = readJson<Source[]>(dataPath(...SOURCES_OUTPUT));
  const evaluation = readJson<Evaluation[]>(dataPath(...EVALUATIONS_OUTPUT)).find(
    (item) => item.settlement_id === demoCase.settlement_id,
  );
  const documents = documentSources(sources);
  const caseDocuments = readScannedPdf
    ? await loadCaseDocuments(demoCase.settlement_id, { readScannedPdf, now: deps.now })
    : NO_CASE_DOCUMENTS;
  const land = demoCase.land_id ? required(lands.get(demoCase.land_id), demoCase.land_id) : null;
  const settlement = required(settlements.get(demoCase.settlement_id), demoCase.settlement_id);
  const { route, lockedStepOrders } = applyRiskRule(
    buildProcedureRoute(demoCase.template_id),
    (land ?? settlement).risks,
  );
  const input = buildCaseInput({
    settlement,
    land,
    evaluation: required(evaluation, demoCase.settlement_id),
    route,
    lockedStepOrders,
    routeSources: procedureSources(route),
    availableNorms: await listCachedNorms(cacheDir()),
    availableDocuments: availableDocuments([...documents, ...caseDocuments.sources]),
    knownSources: sources,
    caseDocuments: caseDocuments.documents,
    documentChecklists: loadDocumentChecklists(),
    runId: `${AGENT_RUN_ID_PREFIX}-${demoCase.settlement_id}-${compactTimestamp(deps.now())}`,
    reportId: `${REPORT_ID_PREFIX}-${demoCase.settlement_id}`,
  });
  mkdirSync(output.agentRuns, { recursive: true });
  mkdirSync(output.deliveries, { recursive: true });
  const agentRunPath = (runId: string): string => join(output.agentRuns, `${runId}.json`);
  const result = await runCaseFileAgent(input, {
    ...deps,
    port: legalResearchPort(documents, caseDocuments),
    onRunChange: (run) => writeJson(agentRunPath(run.id), run),
  });
  writeJson(agentRunPath(result.run.id), result.run);
  writeJson(join(output.deliveries, `${demoCase.settlement_id}.json`), {
    settlement_id: demoCase.settlement_id,
    land_id: demoCase.land_id,
    agent_run_id: result.run.id,
    delivery: result.delivery,
  });
  const added = newSources(result.sources);
  const totalSources = output.updatesSources ? upsertSources(added) : null;
  console.log(
    JSON.stringify({
      settlement_id: demoCase.settlement_id,
      agent_run_id: result.run.id,
      status: result.run.status,
      steps: result.run.steps.length,
      usage: result.run.usage,
      sources: result.sources.length,
      added_sources: added.length,
      total_sources: totalSources,
    }),
  );
};

const main = async (): Promise<void> => {
  getConfig();
  const agentConfig = loadAgentConfig();
  const client = await createAnthropicClient(agentConfig);
  const args = process.argv.slice(2);
  const readScannedPdf = args.includes(WITH_CASE_DOCUMENTS_FLAG)
    ? createScannedPdfReader({ client, model: agentConfig.extractModel })
    : null;
  const deps: CaseFileDeps = {
    client,
    config: agentConfig,
    systemPrompt: readFileSync(resolve(getRepoRoot(), ...CASE_FILE_SYSTEM_PROMPT), 'utf-8'),
    port: legalResearchPort([]),
    now: () => new Date(),
  };
  const { cases } = readJson<{ cases: DemoCase[] }>(configPath(CASE_FILE_DEMO_CONFIG));
  const onlySettlement = args.find((arg) => arg !== WITH_CASE_DOCUMENTS_FLAG);
  const selected = cases.filter(
    (demoCase) => !onlySettlement || demoCase.settlement_id === onlySettlement,
  );
  for (const demoCase of selected) {
    await runDemoCase(demoCase, deps, readScannedPdf).catch((error: unknown) => {
      process.exitCode = 1;
      console.error(
        JSON.stringify({
          event: 'case_file_failed',
          settlement_id: demoCase.settlement_id,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    });
  }
};

await main();
