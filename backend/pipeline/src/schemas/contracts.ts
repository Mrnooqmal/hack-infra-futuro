import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { getRepoRoot } from '../config/index.ts';

const CONTRACTS_DIR = resolve(getRepoRoot(), 'docs', 'CONTRACTS');
const SCHEMA_FILE = /\.schema\.json$/;

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats.default(ajv);

readdirSync(CONTRACTS_DIR)
  .filter((file) => SCHEMA_FILE.test(file))
  .forEach((file) =>
    ajv.addSchema(JSON.parse(readFileSync(resolve(CONTRACTS_DIR, file), 'utf-8'))),
  );

const validators = new Map<string, ReturnType<typeof ajv.compile>>();

const validatorFor = (schemaFile: string) => {
  const existing = validators.get(schemaFile);
  if (existing) {
    return existing;
  }
  const compiled = ajv.getSchema(schemaFile);
  if (!compiled) {
    throw new Error(`Unknown contract schema: ${schemaFile}`);
  }
  validators.set(schemaFile, compiled);
  return compiled;
};

export const contractErrors = (schemaFile: string, value: unknown): string[] => {
  const validate = validatorFor(schemaFile);
  return validate(value)
    ? []
    : (validate.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message ?? ''}`);
};

export const assertContract = (schemaFile: string, items: unknown[], label: string): void => {
  const failures = items.flatMap((item, i) =>
    contractErrors(schemaFile, item).map((error) => `${label}[${i}] ${error}`),
  );
  if (failures.length > 0) {
    throw new Error(`Contract ${schemaFile} failed:\n${failures.slice(0, 20).join('\n')}`);
  }
};
