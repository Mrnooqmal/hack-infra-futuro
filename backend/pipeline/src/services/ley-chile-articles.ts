import {
  LEYCHILE_ARTICLE_KIND,
  LEYCHILE_EXCERPT_MAX_CHARS,
  LEYCHILE_NORM_ENDPOINT,
  LEYCHILE_NORM_PAGE_LIMIT,
} from '../constants/croma.ts';
import { isCached, readCached } from '../integrations/croma/cache.ts';
import type { SourceRecord } from '../types/settlement.ts';

const LEY_CHILE_SOURCE_ID = /^ley_chile:(\d+):art(.+)$/;
const TRUNCATION_MARK = '...';

export interface LegalArticleRef {
  title: string;
  reference: string;
}

export interface NormPart {
  kind: string;
  name: string | null;
  text: string;
  transitory: boolean;
  version_date: string | null;
}

export interface NormDocument {
  official_url: string | null;
  has_more?: boolean;
  articles: NormPart[];
}

export const parseLeyChileId = (sourceId: string): { normId: string; article: string } => {
  const match = LEY_CHILE_SOURCE_ID.exec(sourceId);
  if (!match?.[1] || !match[2]) {
    throw new Error(`Not a ley_chile article id: ${sourceId}`);
  }
  return { normId: match[1], article: match[2] };
};

export const excerptOf = (text: string, maxChars = LEYCHILE_EXCERPT_MAX_CHARS): string => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) {
    return clean;
  }
  const cut = clean.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > 0 ? cut.slice(0, lastSpace) : cut}${TRUNCATION_MARK}`;
};

export const findArticle = (norm: NormDocument, article: string): NormPart => {
  const part = norm.articles.find(
    (p) => p.kind === LEYCHILE_ARTICLE_KIND && p.name === article && !p.transitory,
  );
  if (!part) {
    throw new Error(`Article ${article} not found in the cached norm`);
  }
  return part;
};

const normBody = (normId: string) => ({ norm_id: normId, limit: LEYCHILE_NORM_PAGE_LIMIT });

export const readCachedNorm = (normId: string): NormDocument => {
  const body = normBody(normId);
  if (!isCached(LEYCHILE_NORM_ENDPOINT, body)) {
    throw new Error(`Norm ${normId} is not in data/cache; fetch it with an approved Croma query`);
  }
  const data = readCached(LEYCHILE_NORM_ENDPOINT, body).cuerpo?.data as
    { norm?: NormDocument | null } | undefined;
  if (!data?.norm) {
    throw new Error(`Cached response for norm ${normId} has no norm`);
  }
  if (data.norm.has_more) {
    throw new Error(`Cached norm ${normId} is paginated; raise the page limit or read next_offset`);
  }
  return data.norm;
};

export const articleSource = (
  sourceId: string,
  ref: LegalArticleRef,
  norm: NormDocument,
  retrievedAt: string,
): SourceRecord => {
  const part = findArticle(norm, parseLeyChileId(sourceId).article);
  return {
    id: sourceId,
    type: 'ley_chile',
    title: ref.title,
    url: norm.official_url,
    reference: ref.reference,
    excerpt: excerptOf(part.text),
    data_date: part.version_date,
    retrieved_at: retrievedAt,
  };
};
