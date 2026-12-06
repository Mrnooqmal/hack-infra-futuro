import { EXTERNAL_CONTENT_TAG, MAX_EXCERPT_CHARS } from '../../constants/case-file-agent';
import type { CapturedSource } from './source-registry';

const TAG_PATTERN = new RegExp(`<\\s*/?\\s*${EXTERNAL_CONTENT_TAG}`, 'gi');

const neutralize = (text: string): string => text.replace(TAG_PATTERN, '[etiqueta removida]');

const quoted = (value: string): string => neutralize(value).replaceAll('"', "'");

export const clipExcerpt = (text: string | null): string | null =>
  text === null ? null : text.slice(0, MAX_EXCERPT_CHARS);

const wrapSource = (source: CapturedSource): string =>
  [
    `<${EXTERNAL_CONTENT_TAG} source_id="${quoted(source.id)}" titulo="${quoted(source.title)}">`,
    neutralize(source.excerpt ?? 'Sin texto disponible: esta fuente no se puede citar.'),
    `</${EXTERNAL_CONTENT_TAG}>`,
  ].join('\n');

export const renderSources = (sources: readonly CapturedSource[]): string =>
  sources.length === 0 ? 'Sin resultados.' : sources.map(wrapSource).join('\n\n');
