import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const CONTRACTS_DIR = join(import.meta.dirname, '..', '..', '..', 'docs', 'CONTRACTS');
export const SCHEMA_SUFFIX = '.schema.json';

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

export const readSchemas = () =>
  new Map(
    readdirSync(CONTRACTS_DIR)
      .filter((file) => file.endsWith(SCHEMA_SUFFIX))
      .sort()
      .map((file) => [file, readJson(join(CONTRACTS_DIR, file))]),
  );
