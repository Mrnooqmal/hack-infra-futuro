import { writeFileSync } from 'node:fs';
import { configPath } from '../constants/paths.ts';
import { assertContract } from '../schemas/contracts.ts';
import { documentArticleSources } from '../services/procedure-document-sources.ts';
import { articleSource, parseLeyChileId, readCachedNorm } from '../services/ley-chile-articles.ts';
import { upsertSources } from '../services/source-registry.ts';
import { procedureTemplates } from '../sources/procedure-templates.ts';

const PROCEDURE_TEMPLATES_PATH = configPath('procedure-templates.json');
const JSON_INDENT = 2;

const leyChileSources = Object.entries(procedureTemplates.legal_articles).map(([id, ref]) =>
  articleSource(
    id,
    ref,
    readCachedNorm(parseLeyChileId(id).normId),
    procedureTemplates.legal_articles_retrieved_at,
  ),
);

const sources = [...leyChileSources, ...documentArticleSources(procedureTemplates)];

assertContract('source.schema.json', sources, 'sources');
writeFileSync(
  PROCEDURE_TEMPLATES_PATH,
  `${JSON.stringify({ ...procedureTemplates, sources }, null, JSON_INDENT)}\n`,
);
const totalSources = upsertSources(sources);
console.log(
  `procedure-templates: ${leyChileSources.length} ley_chile sources from data/cache, ` +
    `${sources.length - leyChileSources.length} uploaded_document sources from data/documents; ${totalSources} in sources.json`,
);
