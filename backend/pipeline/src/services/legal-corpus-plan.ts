import type { LegalCorpusConfig } from '../../../src/config/legal-corpus.ts';
import { MAX_RESULTS_PER_SEARCH } from '../../../src/constants/case-file-agent.ts';
import { SEARCH_ROUTES, TEMPLATE_PLACEHOLDERS } from '../../../src/constants/legal-corpus.ts';
import type { LegalCorpus, SearchKind } from '../../../src/schemas/legal-corpus.ts';
import { wasSearched } from '../../../src/services/legal-corpus/corpus-entries.ts';
import { createLiveQuota } from '../../../src/services/legal-corpus/live-quota.ts';
import { PLAN_ACTIONS } from '../constants/legal-corpus.ts';

export interface PlannedQuery {
  kind: SearchKind;
  query: string;
}

export interface SettlementLabel {
  name: string;
  commune: string;
}

export interface PlanDecision extends PlannedQuery {
  action: (typeof PLAN_ACTIONS)[keyof typeof PLAN_ACTIONS];
  units: number;
}

export type CachedCheck = (route: string, body: { query: string; per_page: number }) => boolean;

const fillTemplate = (template: string, settlement: SettlementLabel): string =>
  template
    .replaceAll(TEMPLATE_PLACEHOLDERS.name, settlement.name)
    .replaceAll(TEMPLATE_PLACEHOLDERS.commune, settlement.commune);

const unique = (queries: PlannedQuery[]): PlannedQuery[] => {
  const seen = new Set<string>();
  return queries.filter(({ kind, query }) => {
    const key = `${kind}|${query}`;
    return !seen.has(key) && seen.add(key);
  });
};

export const planQueries = (
  config: LegalCorpusConfig,
  settlements: SettlementLabel[],
): PlannedQuery[] => {
  const { topics } = config;
  const fromTemplates = (kind: SearchKind, templates: string[]): PlannedQuery[] =>
    settlements.flatMap((settlement) =>
      templates.map((template) => ({ kind, query: fillTemplate(template, settlement) })),
    );
  return unique([
    ...topics.dictamenes.map((query) => ({ kind: 'dictamen' as const, query })),
    ...topics.rulings.map((query) => ({ kind: 'ruling' as const, query })),
    ...fromTemplates('dictamen', topics.settlement_templates.dictamenes),
    ...fromTemplates('ruling', topics.settlement_templates.rulings),
  ]);
};

export const uncachedUnits = (planned: PlannedQuery, isCached: CachedCheck): number =>
  SEARCH_ROUTES[planned.kind].filter(
    (route) => !isCached(route, { query: planned.query, per_page: MAX_RESULTS_PER_SEARCH }),
  ).length;

export const decidePlan = (
  plan: PlannedQuery[],
  corpus: LegalCorpus,
  config: LegalCorpusConfig,
  isCached: CachedCheck,
): PlanDecision[] => {
  const quota = createLiveQuota(config.quota);
  let spent = corpus.live_queries_used;
  return plan.map((planned) => {
    if (wasSearched(corpus, planned.kind, planned.query)) {
      return { ...planned, action: PLAN_ACTIONS.alreadySearched, units: 0 };
    }
    const units = uncachedUnits(planned, isCached);
    if (!quota.tryAcquire(units, spent)) {
      return { ...planned, action: PLAN_ACTIONS.overQuota, units };
    }
    spent += units;
    return { ...planned, action: PLAN_ACTIONS.run, units };
  });
};
