import { checkContract } from '../../schemas/contracts';
import { requiresExcerpt, type SourceRegistry } from './source-registry';

export type CitationProblemReason = 'not_captured' | 'missing_excerpt' | 'out_of_contract';

export interface CitationProblem {
  source_id: string;
  reason: CitationProblemReason;
}

export interface CitationCheck {
  valid: boolean;
  problems: CitationProblem[];
}

const problemFor = (sourceId: string, registry: SourceRegistry): CitationProblem | null => {
  const source = registry.find(sourceId);
  if (!source) {
    return { source_id: sourceId, reason: 'not_captured' };
  }
  if (requiresExcerpt(source.type) && !source.excerpt?.trim()) {
    return { source_id: sourceId, reason: 'missing_excerpt' };
  }
  if (!checkContract('source', source).valid) {
    return { source_id: sourceId, reason: 'out_of_contract' };
  }
  return null;
};

export const checkCitations = (
  sourceIds: readonly string[],
  registry: SourceRegistry,
): CitationCheck => {
  const problems = [...new Set(sourceIds)]
    .map((sourceId) => problemFor(sourceId, registry))
    .filter((problem): problem is CitationProblem => problem !== null);
  return { valid: problems.length === 0, problems };
};
