import type { CommuneSummary, Evaluation } from '@hif/contracts';
import { summarizeCommune } from './commune-summary.ts';
import { candidatesFor, evaluateSettlement, type EngineInput } from './evaluation-engine.ts';
import type { Candidate } from '../types/engine.ts';

export interface EngineOutput {
  evaluations: Evaluation[];
  summaries: CommuneSummary[];
}

const byCommune = <Item extends { properties: { commune: string } }>(
  items: Item[],
): Map<string, Item[]> =>
  items.reduce((groups, item) => {
    const key = item.properties.commune;
    groups.set(key, [...(groups.get(key) ?? []), item]);
    return groups;
  }, new Map<string, Item[]>());

export const runEngine = (input: EngineInput): EngineOutput => {
  const settlements = [...input.settlements].sort((a, b) =>
    a.properties.id.localeCompare(b.properties.id),
  );
  const candidatesBySettlement = new Map<string, Candidate[]>(
    settlements.map((s) => [s.properties.id, candidatesFor(s, input.lands, input.rules)]),
  );
  const evaluations = settlements.map((s) =>
    evaluateSettlement(s, candidatesBySettlement.get(s.properties.id) ?? [], input),
  );
  const summaries = [...byCommune(settlements)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([commune, communeSettlements]) =>
      summarizeCommune({
        commune,
        settlements: communeSettlements,
        candidatesBySettlement,
        lands: input.lands,
        rules: input.rules,
        generatedAt: input.generatedAt,
      }),
    );
  return { evaluations, summaries };
};
