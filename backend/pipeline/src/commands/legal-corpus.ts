import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentRun, Source } from '@hif/contracts';
import { getConfig } from '../config/index.ts';
import { legalCorpusConfig } from '../../../src/config/legal-corpus.ts';
import { MAX_RESULTS_PER_SEARCH } from '../../../src/constants/case-file-agent.ts';
import { createCromaLegalResearch } from '../../../src/integrations/croma/legal-research.ts';
import { AGENT_RUNS_DIR } from '../constants/case-files.ts';
import {
  DRY_RUN_FLAG,
  IMPORT_FLAG,
  LEGAL_CORPUS_LOG_EVENTS,
  PLAN_ACTIONS,
} from '../constants/legal-corpus.ts';
import { CACHE_DIR, dataPath } from '../constants/paths.ts';
import { SOURCES_OUTPUT } from '../constants/sources.ts';
import { isCached, queryCroma } from '../integrations/croma/client.ts';
import { demoSettlementLabels } from '../services/demo-settlements.ts';
import { importFromRuns } from '../services/legal-corpus-import.ts';
import { decidePlan, planQueries, type PlanDecision } from '../services/legal-corpus-plan.ts';
import { createLegalCorpusStore } from '../services/legal-corpus-port.ts';
import { executePlan } from '../services/legal-corpus-run.ts';

const readJson = <Value>(path: string): Value => JSON.parse(readFileSync(path, 'utf-8')) as Value;

const log = (event: string, payload: Record<string, unknown>): void =>
  console.log(JSON.stringify({ event, ...payload }));

const summarize = (decisions: PlanDecision[]) => ({
  planned: decisions.length,
  to_run: decisions.filter((decision) => decision.action === PLAN_ACTIONS.run).length,
  units_to_spend: decisions
    .filter((decision) => decision.action === PLAN_ACTIONS.run)
    .reduce((total, decision) => total + decision.units, 0),
  queries: decisions,
});

const importExisting = async (): Promise<void> => {
  const store = createLegalCorpusStore();
  const runsDir = dataPath(...AGENT_RUNS_DIR);
  const runs = readdirSync(runsDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => readJson<AgentRun>(join(runsDir, file)));
  const corpus = importFromRuns(
    await store.load(),
    runs,
    readJson<Source[]>(dataPath(...SOURCES_OUTPUT)),
  );
  await store.save(corpus);
  log(LEGAL_CORPUS_LOG_EVENTS.imported, {
    dictamenes: corpus.dictamenes.length,
    rulings: corpus.rulings.length,
    searches: corpus.searches.length,
    live_queries_used: corpus.live_queries_used,
  });
};

const planned = async () => {
  const store = createLegalCorpusStore();
  const corpus = await store.load();
  const plan = planQueries(legalCorpusConfig, demoSettlementLabels());
  return { store, corpus, decisions: decidePlan(plan, corpus, legalCorpusConfig, isCached) };
};

const runPlan = async (): Promise<void> => {
  getConfig();
  const { store, corpus, decisions } = await planned();
  const live = createCromaLegalResearch({
    query: queryCroma,
    perPage: MAX_RESULTS_PER_SEARCH,
    leyChileCacheDir: dataPath(...CACHE_DIR),
  });
  const result = await executePlan(corpus, decisions, { live, store, now: () => new Date() });
  log(LEGAL_CORPUS_LOG_EVENTS.executed, {
    ...summarize(result.outcomes),
    live_queries_used: result.corpus.live_queries_used,
  });
};

const main = async (): Promise<void> => {
  const flags = process.argv.slice(2);
  if (flags.includes(IMPORT_FLAG)) {
    await importExisting();
  } else if (flags.includes(DRY_RUN_FLAG)) {
    const { corpus, decisions } = await planned();
    log(LEGAL_CORPUS_LOG_EVENTS.planned, {
      ...summarize(decisions),
      live_queries_used: corpus.live_queries_used,
      total_limit: legalCorpusConfig.quota.total_limit,
    });
  } else {
    await runPlan();
  }
};

await main().catch((error: unknown) => {
  process.exitCode = 1;
  log(LEGAL_CORPUS_LOG_EVENTS.failed, {
    error: error instanceof Error ? error.message : String(error),
  });
});
