import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AgentRun, Source } from '@hif/contracts';

const JSON_INDENT = 2;

export const mergeSources = (existing: Source[], incoming: Source[]): Source[] => {
  const known = new Set(existing.map((source) => source.id));
  const added = incoming.filter((source) => {
    const isNew = !known.has(source.id);
    known.add(source.id);
    return isNew;
  });
  return [...existing, ...added];
};

const writeJson = async (path: string, value: unknown): Promise<void> =>
  writeFile(path, `${JSON.stringify(value, null, JSON_INDENT)}\n`);

export const appendSources = async (sourcesFile: string, incoming: Source[]): Promise<number> => {
  const existing = JSON.parse(await readFile(sourcesFile, 'utf-8')) as Source[];
  const merged = mergeSources(existing, incoming);
  await writeJson(sourcesFile, merged);
  return merged.length - existing.length;
};

export const writeAgentRun = async (agentRunsDir: string, run: AgentRun): Promise<string> => {
  await mkdir(agentRunsDir, { recursive: true });
  const path = join(agentRunsDir, `${run.id}.json`);
  await writeJson(path, run);
  return path;
};
