import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dataPath } from '../constants/paths.ts';
import { SOURCES_OUTPUT } from '../constants/sources.ts';
import { dataSources, rawFilePath } from '../sources/raw-files.ts';
import type { SourceRecord } from '../types/settlement.ts';

export const rawRetrievedAt = (sourceName: string): string =>
  statSync(rawFilePath(sourceName)).mtime.toISOString();

export const rawSourceRecord = (
  sourceName: string,
  fields: Pick<SourceRecord, 'id' | 'type'> & Partial<SourceRecord>,
): SourceRecord => {
  const source = dataSources()[sourceName];
  return {
    title: source?.title ?? sourceName,
    url: source?.page_url ?? source?.url ?? null,
    reference: null,
    excerpt: source?.excerpt ?? null,
    data_date: source?.data_date ?? null,
    retrieved_at: rawRetrievedAt(sourceName),
    ...fields,
  };
};

const readSources = (file: string): SourceRecord[] =>
  existsSync(file) ? (JSON.parse(readFileSync(file, 'utf-8')) as SourceRecord[]) : [];

export const upsertSources = (records: SourceRecord[]): number => {
  const file = dataPath(...SOURCES_OUTPUT);
  const byId = new Map(readSources(file).map((s) => [s.id, s]));
  records.forEach((record) => byId.set(record.id, record));
  const merged = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`);
  return merged.length;
};
