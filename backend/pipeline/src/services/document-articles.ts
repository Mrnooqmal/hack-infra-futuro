import type { SourceRecord } from '../types/settlement.ts';
import { excerptOf } from './ley-chile-articles.ts';

const ARTICLE_HEADING = /Art[íi]culo\s+\d[\d.]*(?:\s*bis)?\s*[°º]?\s*(?:\.-|\.(?!\d)|-)/g;
const AMENDMENT_NOTE =
  /\s*(?:Ley|LEY|Decreto|DECRETO|DTO|DFL|D\.F\.L\.)\s+[^\n]{0,90}?D\.O\.\s?\d{1,2}\.\d{1,2}\.\d{4}/g;
const NOTE_MARK = /\bNOTA\s*\d*(?=\s)/g;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const headingFor = (article: string): RegExp =>
  new RegExp(`Art[íi]culo\\s+${escapeRegExp(article)}\\s*[°º]?\\s*(?:\\.-|\\.(?!\\d)|-)`, 'g');

const nextHeadingAfter = (text: string, from: number): number => {
  ARTICLE_HEADING.lastIndex = from;
  const next = ARTICLE_HEADING.exec(text);
  return next ? next.index : text.length;
};

export const articleText = (text: string, article: string): string => {
  const heading = headingFor(article).exec(text);
  if (!heading) {
    throw new Error(`Article ${article} not found in the document`);
  }
  const start = heading.index;
  return text.slice(start, nextHeadingAfter(text, start + heading[0].length));
};

export const withoutAmendmentNotes = (text: string): string =>
  text.replace(AMENDMENT_NOTE, ' ').replace(NOTE_MARK, ' ');

const FRAGMENT_JOINER = ' [...] ';
const HEADING_ONLY = /^Art[íi]culo\s+[^\s]+(?:\s*bis)?\s*[°º]?\s*(?:\.-|\.|-)/;

const fragmentOf = (clean: string, fragment: string): string => {
  const start = clean.indexOf(fragment);
  if (start < 0) {
    throw new Error(`Fragment not found in the article: ${fragment}`);
  }
  const heading = HEADING_ONLY.exec(clean)?.[0] ?? '';
  return `${heading}${FRAGMENT_JOINER}${clean.slice(start)}`;
};

export const articleExcerpt = (text: string, article: string, fragment?: string): string => {
  const clean = excerptOf(withoutAmendmentNotes(articleText(text, article)), Infinity);
  return excerptOf(fragment ? fragmentOf(clean, fragment) : clean);
};

export interface DocumentArticleRef {
  document: string;
  article: string;
  title: string;
  fragment?: string;
}

export interface DocumentInfo {
  title: string;
  reference: string;
  official_url: string;
  data_date: string | null;
  retrieved_at: string;
}

export const documentArticleSource = (
  sourceId: string,
  ref: DocumentArticleRef,
  document: DocumentInfo,
  text: string,
): SourceRecord => ({
  id: sourceId,
  type: 'uploaded_document',
  title: ref.title,
  url: document.official_url,
  reference: `${document.reference}, art. ${ref.article}`,
  excerpt: articleExcerpt(text, ref.article, ref.fragment),
  data_date: document.data_date,
  retrieved_at: document.retrieved_at,
});
