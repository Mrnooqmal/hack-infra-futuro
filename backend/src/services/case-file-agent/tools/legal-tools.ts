import { z } from 'zod/v4';
import toolPrompts from '../../../../prompts/case-file-agent/tools.json' with { type: 'json' };
import {
  CASE_FILE_TOOL_NAMES,
  EXCERPT_SEPARATOR,
  MAX_EXCERPT_CHARS,
  MAX_RESULTS_PER_SEARCH,
} from '../../../constants/case-file-agent';
import { SOURCE_TITLES, TOOL_STEP_MESSAGES } from '../../../constants/case-file-agent-messages';
import {
  ArticleUnavailableError,
  type ArticleText,
  type DictamenHit,
  type DocumentPassage,
  type RulingHit,
} from '../legal-research-port';
import { clipExcerpt, sourceIdFor, type CapturedSource } from '../source-registry';
import { researchTool, type ToolContext } from './research-tool';

const PROMPTS = {
  searchDictamenes: toolPrompts[CASE_FILE_TOOL_NAMES.searchDictamenes],
  searchRulings: toolPrompts[CASE_FILE_TOOL_NAMES.searchRulings],
  readArticle: toolPrompts[CASE_FILE_TOOL_NAMES.readArticle],
  readDocument: toolPrompts[CASE_FILE_TOOL_NAMES.readDocument],
};

const querySchema = (fields: { consulta: string }) =>
  z.object({ consulta: z.string().min(1).describe(fields.consulta) });

const ARTICLE_SCHEMA = z.object({
  id_norma: z.string().min(1).describe(PROMPTS.readArticle.fields.id_norma),
  articulo: z.string().min(1).describe(PROMPTS.readArticle.fields.articulo),
});

const DOCUMENT_SCHEMA = z.object({
  slug: z.string().min(1).describe(PROMPTS.readDocument.fields.slug),
  consulta: z.string().min(1).describe(PROMPTS.readDocument.fields.consulta),
});

const slug = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const dictamenSource = (hit: DictamenHit, retrievedAt: string): CapturedSource => ({
  id: sourceIdFor('contraloria_dictamen', hit.id),
  type: 'contraloria_dictamen',
  title: hit.title,
  url: hit.url,
  reference: SOURCE_TITLES.dictamenReference(hit.number, hit.year),
  excerpt: clipExcerpt(hit.text),
  data_date: hit.date,
  retrieved_at: retrievedAt,
});

const rulingSource = (hit: RulingHit, retrievedAt: string): CapturedSource => ({
  id: sourceIdFor('court_ruling', `${slug(hit.court)}:${hit.rol}`),
  type: 'court_ruling',
  title: hit.title,
  url: hit.url,
  reference: SOURCE_TITLES.rulingReference(hit.court, hit.rol),
  excerpt: clipExcerpt(hit.text),
  data_date: hit.date,
  retrieved_at: retrievedAt,
});

const articleSource = (article: ArticleText, retrievedAt: string): CapturedSource => ({
  id: sourceIdFor('ley_chile', `${article.norm_id}:art${article.article}`),
  type: 'ley_chile',
  title: SOURCE_TITLES.article(article.norm_title, article.article),
  url: article.url,
  reference: SOURCE_TITLES.articleReference(article.article),
  excerpt: clipExcerpt(article.text),
  data_date: null,
  retrieved_at: retrievedAt,
});

const passageText = (passage: DocumentPassage): string =>
  passage.location ? `[${passage.location}] ${passage.text}` : passage.text;

const fairShares = (lengths: number[], budget: number): number[] => {
  const shares = lengths.map(() => 0);
  let remaining = budget;
  const pending = lengths.map((length, index) => ({ length, index }));
  pending.sort((a, b) => a.length - b.length);
  pending.forEach(({ length, index }, position) => {
    const share = Math.min(length, Math.floor(remaining / (pending.length - position)));
    shares[index] = share;
    remaining -= share;
  });
  return shares;
};

const sharedExcerpt = (passages: DocumentPassage[]): string => {
  const texts = passages.map(passageText);
  const budget = MAX_EXCERPT_CHARS - EXCERPT_SEPARATOR.length * (texts.length - 1);
  const shares = fairShares(
    texts.map((text) => text.length),
    budget,
  );
  return texts.map((text, index) => text.slice(0, shares[index])).join(EXCERPT_SEPARATOR);
};

const documentSource = (
  documentSlug: string,
  passages: DocumentPassage[],
  retrievedAt: string,
): CapturedSource[] => {
  const first = passages[0];
  if (!first) {
    return [];
  }
  return [
    {
      id: sourceIdFor('uploaded_document', documentSlug),
      type: 'uploaded_document',
      title: first.title,
      url: null,
      reference:
        passages
          .map((passage) => passage.location)
          .filter(Boolean)
          .join(', ') || null,
      excerpt: sharedExcerpt(passages),
      data_date: null,
      retrieved_at: retrievedAt,
    },
  ];
};

const firstResults = <T>(items: T[]): T[] => items.slice(0, MAX_RESULTS_PER_SEARCH);

const documentTool = (
  context: ToolContext,
  readDocument: NonNullable<ToolContext['port']['readDocument']>,
  retrievedAt: () => string,
) =>
  researchTool(
    {
      name: CASE_FILE_TOOL_NAMES.readDocument,
      description: PROMPTS.readDocument.description,
      inputSchema: DOCUMENT_SCHEMA,
      kind: 'read_document',
      fetchSources: async ({ slug: documentSlug, consulta }) =>
        documentSource(
          documentSlug,
          firstResults(await readDocument(documentSlug, consulta)),
          retrievedAt(),
        ),
      describe: ({ slug: documentSlug, consulta }, found) =>
        TOOL_STEP_MESSAGES.readDocument.done(documentSlug, consulta, found),
      describeFailure: ({ slug: documentSlug }) =>
        TOOL_STEP_MESSAGES.readDocument.failed(documentSlug),
    },
    context,
  );

export const buildLegalTools = (context: ToolContext) => {
  const retrievedAt = (): string => context.now().toISOString();
  const { readDocument } = context.port;
  return [
    researchTool(
      {
        name: CASE_FILE_TOOL_NAMES.searchDictamenes,
        description: PROMPTS.searchDictamenes.description,
        inputSchema: querySchema(PROMPTS.searchDictamenes.fields),
        kind: 'tool_call',
        fetchSources: async ({ consulta }) =>
          firstResults(await context.port.searchDictamenes(consulta)).map((hit) =>
            dictamenSource(hit, retrievedAt()),
          ),
        describe: ({ consulta }, found) =>
          TOOL_STEP_MESSAGES.searchDictamenes.done(consulta, found),
        describeFailure: ({ consulta }) => TOOL_STEP_MESSAGES.searchDictamenes.failed(consulta),
      },
      context,
    ),
    researchTool(
      {
        name: CASE_FILE_TOOL_NAMES.searchRulings,
        description: PROMPTS.searchRulings.description,
        inputSchema: querySchema(PROMPTS.searchRulings.fields),
        kind: 'tool_call',
        fetchSources: async ({ consulta }) =>
          firstResults(await context.port.searchRulings(consulta)).map((hit) =>
            rulingSource(hit, retrievedAt()),
          ),
        describe: ({ consulta }, found) => TOOL_STEP_MESSAGES.searchRulings.done(consulta, found),
        describeFailure: ({ consulta }) => TOOL_STEP_MESSAGES.searchRulings.failed(consulta),
      },
      context,
    ),
    researchTool(
      {
        name: CASE_FILE_TOOL_NAMES.readArticle,
        description: PROMPTS.readArticle.description,
        inputSchema: ARTICLE_SCHEMA,
        kind: 'tool_call',
        fetchSources: async ({ id_norma, articulo }) => [
          articleSource(await context.port.readArticle(id_norma, articulo), retrievedAt()),
        ],
        describe: ({ id_norma, articulo }) =>
          TOOL_STEP_MESSAGES.readArticle.done(id_norma, articulo),
        describeFailure: ({ id_norma, articulo }) =>
          TOOL_STEP_MESSAGES.readArticle.failed(id_norma, articulo),
        describeUnavailable: (error, { id_norma, articulo }) =>
          error instanceof ArticleUnavailableError
            ? TOOL_STEP_MESSAGES.readArticle.notCached(id_norma, articulo)
            : null,
      },
      context,
    ),
    ...(readDocument ? [documentTool(context, readDocument, retrievedAt)] : []),
  ];
};
