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
  article.kind === LEY_CHILE_ARTICLE_KIND &&
  articleNumber(article.name ?? '') === articleNumber(number) &&
  Boolean(article.text?.trim());

const toArticleText = (article: CachedArticle, number: string): ArticleText => ({
  norm_id: article.norm_id,
  article: number,
  norm_title: article.norm_title ?? article.norm_id,
  url: article.url,
  text: article.text ?? '',
});

export const createLeyChileCacheReader =
  (cacheDir: string) =>
  async (normId: string, number: string): Promise<ArticleText> => {
    const files = (await readdir(cacheDir)).filter((file) =>
      file.startsWith(LEY_CHILE_CACHE_PREFIX),
    );
    for (const file of files) {
      const found = (await readCachedArticles(join(cacheDir, file))).find((article) =>
        matches(article, normId, number),
      );
      if (found) {
        return toArticleText(found, number);
      }
    }
    throw new Error(`Article ${number} of norm ${normId} is not in the Ley Chile cache`);
  };
