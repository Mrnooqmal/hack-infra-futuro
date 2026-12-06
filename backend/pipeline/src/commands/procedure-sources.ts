import { writeFileSync } from 'node:fs';
import { configPath } from '../constants/paths.ts';
import { assertContract } from '../schemas/contracts.ts';
import {
  articleSource,
  parseLeyChileId,
  readCachedNorm,
  type NormDocument,
} from '../services/ley-chile-articles.ts';
import { procedureTemplates } from '../sources/procedure-templates.ts';

const PROCEDURE_TEMPLATES_PATH = configPath('procedure-templates.json');
const JSON_INDENT = 2;

const loadNorms = async (sourceIds: string[]): Promise<Map<string, NormDocument>> => {
  const normIds = [...new Set(sourceIds.map((id) => parseLeyChileId(id).normId))];
  const norms = await Promise.all(
    normIds.map(async (id) => [id, await readCachedNorm(id)] as const),
  );
  return new Map(norms);
};

const buildSources = async () => {
  const entries = Object.entries(procedureTemplates.legal_articles);
  const norms = await loadNorms(entries.map(([id]) => id));
  return entries.map(([id, ref]) =>
    articleSource(
      id,
      ref,
      norms.get(parseLeyChileId(id).normId) as NormDocument,
      procedureTemplates.legal_articles_retrieved_at,
    ),
  );
};

const sources = await buildSources();
assertContract('source.schema.json', sources, 'sources');
writeFileSync(
  PROCEDURE_TEMPLATES_PATH,
  `${JSON.stringify({ ...procedureTemplates, sources }, null, JSON_INDENT)}\n`,
);
console.log(`procedure-templates: ${sources.length} ley_chile sources from data/cache`);
