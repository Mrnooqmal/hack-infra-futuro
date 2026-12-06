import { z } from 'zod/v4';
import { CASE_FILE_TOOL_NAMES, MAX_RESULTS_PER_SEARCH } from '../../../constants/case-file-agent';
import { clipExcerpt } from '../external-content';
import type { ArticleText, DictamenHit, DocumentPassage, RulingHit } from '../legal-research-port';
import { sourceIdFor, type CapturedSource } from '../source-registry';
import { researchTool, type ToolContext } from './research-tool';

const QUERY_SCHEMA = z.object({
  consulta: z.string().min(1).describe('Términos de búsqueda, sin datos personales'),
});

const ARTICLE_SCHEMA = z.object({
  id_norma: z.string().min(1).describe('idNorma de Ley Chile, por ejemplo el de la LGUC'),
  articulo: z.string().min(1).describe('Número del artículo, por ejemplo 55'),
});

const DOCUMENT_SCHEMA = z.object({
  slug: z.string().min(1).describe('Identificador del documento cargado'),
  consulta: z.string().min(1).describe('Qué buscar dentro del documento'),
});

const slug = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const dictamenSource = (hit: DictamenHit, retrievedAt: string): CapturedSource => ({
  id: sourceIdFor('contraloria_dictamen', hit.number),
  type: 'contraloria_dictamen',
  title: hit.title,
  url: hit.url,
  reference: hit.number,
  excerpt: clipExcerpt(hit.text),
  data_date: hit.date,
  retrieved_at: retrievedAt,
});

const rulingSource = (hit: RulingHit, retrievedAt: string): CapturedSource => ({
  id: sourceIdFor('court_ruling', `${slug(hit.court)}:${hit.rol}`),
  type: 'court_ruling',
  title: hit.title,
  url: hit.url,
  reference: `${hit.court} rol ${hit.rol}`,
  excerpt: clipExcerpt(hit.text),
  data_date: hit.date,
  retrieved_at: retrievedAt,
});

const articleSource = (article: ArticleText, retrievedAt: string): CapturedSource => ({
  id: sourceIdFor('ley_chile', `${article.norm_id}:art${article.article}`),
  type: 'ley_chile',
  title: `${article.norm_title}, artículo ${article.article}`,
  url: article.url,
  reference: `art. ${article.article}`,
  excerpt: clipExcerpt(article.text),
  data_date: null,
  retrieved_at: retrievedAt,
});

const documentSource = (passage: DocumentPassage, retrievedAt: string): CapturedSource => ({
  id: sourceIdFor('uploaded_document', passage.slug),
  type: 'uploaded_document',
  title: passage.title,
  url: null,
  reference: passage.location,
  excerpt: clipExcerpt(passage.text),
  data_date: null,
  retrieved_at: retrievedAt,
});

const firstResults = <T>(items: T[]): T[] => items.slice(0, MAX_RESULTS_PER_SEARCH);

export const buildLegalTools = (context: ToolContext) => {
  const retrievedAt = (): string => context.now().toISOString();
  return [
    researchTool(
      {
        name: CASE_FILE_TOOL_NAMES.searchDictamenes,
        description:
          'Busca dictámenes de la Contraloría General de la República. Devuelve cada dictamen con su source_id y su texto.',
        inputSchema: QUERY_SCHEMA,
        kind: 'tool_call',
        fetchSources: async ({ consulta }) =>
          firstResults(await context.port.searchDictamenes(consulta)).map((hit) =>
            dictamenSource(hit, retrievedAt()),
          ),
        describe: ({ consulta }, found) =>
          `Buscó dictámenes sobre "${consulta}": ${found} resultados.`,
        describeFailure: ({ consulta }) => `No se pudo buscar dictámenes sobre "${consulta}".`,
      },
      context,
    ),
    researchTool(
      {
        name: CASE_FILE_TOOL_NAMES.searchRulings,
        description:
          'Busca fallos de la Corte Suprema y de las Cortes de Apelaciones. Devuelve cada fallo con su source_id y su texto.',
        inputSchema: QUERY_SCHEMA,
        kind: 'tool_call',
        fetchSources: async ({ consulta }) =>
          firstResults(await context.port.searchRulings(consulta)).map((hit) =>
            rulingSource(hit, retrievedAt()),
          ),
        describe: ({ consulta }, found) => `Buscó fallos sobre "${consulta}": ${found} resultados.`,
        describeFailure: ({ consulta }) => `No se pudo buscar fallos sobre "${consulta}".`,
      },
      context,
    ),
    researchTool(
      {
        name: CASE_FILE_TOOL_NAMES.readArticle,
        description:
          'Lee el texto vigente de un artículo de una norma en Ley Chile. Devuelve el artículo con su source_id.',
        inputSchema: ARTICLE_SCHEMA,
        kind: 'tool_call',
        fetchSources: async ({ id_norma, articulo }) => [
          articleSource(await context.port.readArticle(id_norma, articulo), retrievedAt()),
        ],
        describe: ({ id_norma, articulo }) =>
          `Leyó el artículo ${articulo} de la norma ${id_norma}.`,
        describeFailure: ({ id_norma, articulo }) =>
          `No se pudo leer el artículo ${articulo} de la norma ${id_norma}.`,
      },
      context,
    ),
    researchTool(
      {
        name: CASE_FILE_TOOL_NAMES.readDocument,
        description:
          'Busca un pasaje dentro de un documento cargado por el equipo (ordenanza, oficio, informe). Devuelve los pasajes con su source_id.',
        inputSchema: DOCUMENT_SCHEMA,
        kind: 'read_document',
        fetchSources: async ({ slug: documentSlug, consulta }) =>
          firstResults(await context.port.readDocument(documentSlug, consulta)).map((passage) =>
            documentSource(passage, retrievedAt()),
          ),
        describe: ({ slug: documentSlug, consulta }, found) =>
          `Leyó el documento ${documentSlug} buscando "${consulta}": ${found} pasajes.`,
        describeFailure: ({ slug: documentSlug }) =>
          `No se pudo leer el documento ${documentSlug}.`,
      },
      context,
    ),
  ];
};
