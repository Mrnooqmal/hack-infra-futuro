import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Feature, FeatureCollection } from 'geojson';
import { DOWNLOAD_TIMEOUT_MS } from '../constants/http.ts';
import { dataPath, RAW_DIR } from '../constants/paths.ts';
import { dataSources, type DataSource } from '../sources/raw-files.ts';

const { values } = parseArgs({ options: { force: { type: 'boolean', default: false } } });

const fetchOk = async (url: string): Promise<Response> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`Download failed with HTTP ${response.status}: ${url}`);
  }
  return response;
};

const pageUrl = (url: string, offset: number, size: number): string =>
  `${url}&resultOffset=${offset}&resultRecordCount=${size}`;

interface ArcGisPage extends FeatureCollection {
  properties?: { exceededTransferLimit?: boolean };
  exceededTransferLimit?: boolean;
}

const hasMore = (page: ArcGisPage): boolean =>
  Boolean(page.properties?.exceededTransferLimit ?? page.exceededTransferLimit);

const fetchPaged = async (url: string, size: number): Promise<Buffer> => {
  const features: Feature[] = [];
  for (let offset = 0; ; offset += size) {
    const page = (await (await fetchOk(pageUrl(url, offset, size))).json()) as ArcGisPage;
    features.push(...page.features);
    if (!hasMore(page) || page.features.length === 0) {
      break;
    }
  }
  return Buffer.from(JSON.stringify({ type: 'FeatureCollection', features }));
};

const fetchSource = async (source: DataSource): Promise<Buffer> =>
  source.page_size
    ? fetchPaged(source.url, source.page_size)
    : Buffer.from(await (await fetchOk(source.url)).arrayBuffer());

const download = async (name: string, source: DataSource): Promise<void> => {
  const target = resolve(dataPath(...RAW_DIR), source.file);
  if (existsSync(target) && !values.force) {
    console.log(`skip ${name}: ${source.file} already exists`);
    return;
  }
  writeFileSync(target, await fetchSource(source));
  console.log(`saved ${name}: ${source.file}`);
};

mkdirSync(dataPath(...RAW_DIR), { recursive: true });
for (const [name, source] of Object.entries(dataSources())) {
  await download(name, source);
}
