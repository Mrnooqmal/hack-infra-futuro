import { writeFileSync } from 'node:fs';
import { configPath } from '../constants/paths.ts';
import { assertContract } from '../schemas/contracts.ts';
import { articleSource, parseLeyChileId, readCachedNorm } from '../services/ley-chile-articles.ts';
import { procedureTemplates } from '../sources/procedure-templates.ts';

const PROCEDURE_TEMPLATES_PATH = configPath('procedure-templates.json');
const JSON_INDENT = 2;

const sources = Object.entries(procedureTemplates.legal_articles).map(([id, ref]) =>
  articleSource(
    id,
    ref,
    readCachedNorm(parseLeyChileId(id).normId),
    procedureTemplates.legal_articles_retrieved_at,
  ),
);

assertContract('source.schema.json', sources, 'sources');
writeFileSync(
  PROCEDURE_TEMPLATES_PATH,
  `${JSON.stringify({ ...procedureTemplates, sources }, null, JSON_INDENT)}\n`,
);
console.log(`procedure-templates: ${sources.length} ley_chile sources from data/cache`);
