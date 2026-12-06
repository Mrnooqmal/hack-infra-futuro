import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { configPath, dataPath, RAW_DIR } from '../constants/paths.ts';
import { DOWNLOAD_TIMEOUT_MS } from '../constants/http.ts';

interface DataSource {
  url: string;
  file: string;
}

const { values } = parseArgs({ options: { force: { type: 'boolean', default: false } } });

const sources = JSON.parse(readFileSync(configPath('data-sources.json'), 'utf-8')) as Record<
  string,
  DataSource
>;

const download = async (name: string, source: DataSource): Promise<void> => {
  const target = resolve(dataPath(...RAW_DIR), source.file);
  if (existsSync(target) && !values.force) {
    console.log(`skip ${name}: ${source.file} already exists`);
    return;
  }
  const response = await fetch(source.url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`Download of ${name} failed with HTTP ${response.status}`);
  }
  writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  console.log(`saved ${name}: ${source.file}`);
};

mkdirSync(dataPath(...RAW_DIR), { recursive: true });
for (const [name, source] of Object.entries(sources)) {
  await download(name, source);
}
