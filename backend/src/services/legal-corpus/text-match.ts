import {
  DIACRITICS_PATTERN,
  SEARCH_STOP_WORDS,
  TOKEN_SEPARATOR_PATTERN,
} from '../../constants/legal-corpus';

export interface TokenOptions {
  min_token_length: number;
  stem_length: number;
}

export const normalizeText = (text: string): string =>
  text.normalize('NFD').replace(DIACRITICS_PATTERN, '').toLowerCase();

export const stemSet = (text: string, options: TokenOptions): Set<string> =>
  new Set(
    normalizeText(text)
      .split(TOKEN_SEPARATOR_PATTERN)
      .filter(
        (token) => token.length >= options.min_token_length && !SEARCH_STOP_WORDS.includes(token),
      )
      .map((token) => token.slice(0, options.stem_length)),
  );
