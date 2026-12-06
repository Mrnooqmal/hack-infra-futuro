import { EXCERPT_SEPARATOR, EXTERNAL_CONTENT_TAG } from '../../constants/case-file-agent';
import { EXTERNAL_CONTENT_MESSAGES } from '../../constants/case-file-agent-messages';
import type { CapturedSource } from './source-registry';

const TAG_PATTERN = new RegExp(`<\\s*/?\\s*${EXTERNAL_CONTENT_TAG}`, 'gi');

const neutralize = (text: string): string =>
  text.replace(TAG_PATTERN, EXTERNAL_CONTENT_MESSAGES.removedTag);

const quoted = (value: string): string => neutralize(value).replaceAll('"', "'");

const wrapSource = (source: CapturedSource): string =>
  [
    `<${EXTERNAL_CONTENT_TAG} source_id="${quoted(source.id)}" titulo="${quoted(source.title)}">`,
    neutralize(source.excerpt ?? EXTERNAL_CONTENT_MESSAGES.noText),
    `</${EXTERNAL_CONTENT_TAG}>`,
  ].join('\n');

export const renderSources = (sources: readonly CapturedSource[]): string =>
  sources.length === 0
    ? EXTERNAL_CONTENT_MESSAGES.noResults
    : sources.map(wrapSource).join(EXCERPT_SEPARATOR);
