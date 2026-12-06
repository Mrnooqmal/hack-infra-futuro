import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { LEY_CHILE_ARTICLE_KIND, LEY_CHILE_CACHE_PREFIX } from '../../constants/croma-legal';
import type { ArticleText } from '../../services/case-file-agent/legal-research-port';
import {
  leyChileArticlesSearchBodySchema,
  leyChileNormBodySchema,
  type LeyChileArticle,
} from './legal-schemas';

interface CachedArticle extends LeyChileArticle {
  norm_title: string | null;
  url: string | null;
}

const articleNumber = (value: string): string =>
  value
    .toLowerCase()
    .replace(/art[íi]culo|art\.?/g, '')
    .replace(/[°º.\s]/g, '');

const fromNormBody = (cuerpo: unknown): CachedArticle[] => {
  const parsed = leyChileNormBodySchema.safeParse(cuerpo);
  const norm = parsed.success ? parsed.data.data.norm : null;
  return (norm?.articles ?? []).map((article) => ({
    ...article,
    norm_title: norm?.name ?? norm?.title ?? null,
    url: norm?.official_url ?? null,
  }));
};

const fromArticlesSearch = (cuerpo: unknown): CachedArticle[] => {
  const parsed = leyChileArticlesSearchBodySchema.safeParse(cuerpo);
  return (parsed.success ? (parsed.data.data.results ?? []) : []).map((article) => ({
    ...article,
    norm_title: article.norm_name ?? null,
    url: null,
  }));
};

const readCachedArticles = async (file: string): Promise<CachedArticle[]> => {
  const cached = JSON.parse(await readFile(file, 'utf-8')) as { cuerpo?: unknown };
  return [...fromNormBody(cached.cuerpo), ...fromArticlesSearch(cached.cuerpo)];
};

const matches = (article: CachedArticle, normId: string, number: string): boolean =>
  article.norm_id === normId &&
  isReadable(article) &&
  articleNumber(article.name ?? '') === articleNumber(number);

const toArticleText = (article: CachedArticle, number: string): ArticleText => ({
  norm_id: article.norm_id,
  article: number,
  norm_title: article.norm_title ?? article.norm_id,
  url: article.url,
  text: article.text ?? '',
});

const leyChileFiles = async (cacheDir: string): Promise<string[]> =>
  (await readdir(cacheDir))
    .filter((file) => file.startsWith(LEY_CHILE_CACHE_PREFIX))
    .map((file) => join(cacheDir, file));

const isReadable = (article: CachedArticle): boolean =>
  article.kind === LEY_CHILE_ARTICLE_KIND && !article.transitory && Boolean(article.text?.trim());

export const listCachedNorms = async (
  cacheDir: string,
): Promise<Array<{ norm_id: string; title: string }>> => {
  const articles = (await Promise.all((await leyChileFiles(cacheDir)).map(readCachedArticles)))
    .flat()
    .filter(isReadable);
  const titles = new Map(
    articles.map((article) => [article.norm_id, article.norm_title ?? article.norm_id]),
  );
  return [...titles].map(([normId, title]) => ({ norm_id: normId, title }));
};

export const createLeyChileCacheReader =
  (cacheDir: string) =>
  async (normId: string, number: string): Promise<ArticleText> => {
    for (const file of await leyChileFiles(cacheDir)) {
      const found = (await readCachedArticles(file)).find((article) =>
        matches(article, normId, number),
      );
      if (found) {
        return toArticleText(found, number);
      }
    }
    throw new Error(`Article ${number} of norm ${normId} is not in the Ley Chile cache`);
  };
