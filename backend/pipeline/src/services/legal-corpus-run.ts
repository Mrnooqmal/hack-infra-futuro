import type { LegalCorpus } from '../../../src/schemas/legal-corpus.ts';
import type {
  CromaLegalResearch,
  DictamenHit,
  RulingHit,
} from '../../../src/services/case-file-agent/legal-research-port.ts';
import {
  addDictamenes,
  addRulings,
  recordSearch,
  spendQueries,
} from '../../../src/services/legal-corpus/corpus-entries.ts';
import type { CorpusStore } from '../../../src/services/legal-corpus/corpus-store.ts';
import { PLAN_ACTIONS } from '../constants/legal-corpus.ts';
import type { PlanDecision } from './legal-corpus-plan.ts';

export interface RunDeps {
  live: CromaLegalResearch;
  store: CorpusStore;
  now: () => Date;
}

export interface RunOutcome extends PlanDecision {
  results: number;
}

const searchLive = async (decision: PlanDecision, deps: RunDeps) =>
  decision.kind === 'dictamen'
    ? deps.live.searchDictamenes(decision.query)
    : deps.live.searchRulings(decision.query);

const searchAndAdd = async (
  corpus: LegalCorpus,
  decision: PlanDecision,
  deps: RunDeps,
): Promise<{ corpus: LegalCorpus; results: number }> => {
  const recorded = { query: decision.query, retrievedAt: deps.now().toISOString() };
  const spent = spendQueries(corpus, decision.units);
  const hits = await searchLive(decision, deps).catch(async (error: unknown) => {
    await deps.store.save(spent);
    throw error;
  });
  const withHits =
    decision.kind === 'dictamen'
      ? addDictamenes(spent, hits as DictamenHit[], recorded)
      : addRulings(spent, hits as RulingHit[], recorded);
  return {
    corpus: recordSearch(withHits, decision.kind, recorded, hits.length),
    results: hits.length,
  };
};

export const executePlan = async (
  corpus: LegalCorpus,
  decisions: PlanDecision[],
  deps: RunDeps,
): Promise<{ corpus: LegalCorpus; outcomes: RunOutcome[] }> => {
  let current = corpus;
  const outcomes: RunOutcome[] = [];
  for (const decision of decisions) {
    if (decision.action !== PLAN_ACTIONS.run) {
      outcomes.push({ ...decision, results: 0 });
      continue;
    }
    const done = await searchAndAdd(current, decision, deps);
    current = done.corpus;
    await deps.store.save(current);
    outcomes.push({ ...decision, results: done.results });
  }
  return { corpus: current, outcomes };
};
