import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { getRepoRoot } from '../config/index.ts';

const contractPath = (file: string): string => resolve(getRepoRoot(), 'docs', 'CONTRACTS', file);

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats.default(ajv);

const validators = new Map<string, ReturnType<typeof ajv.compile>>();

const validatorFor = (schemaFile: string) => {
  const existing = validators.get(schemaFile);
  if (existing) {
    return existing;
  }
  const compiled = ajv.compile(JSON.parse(readFileSync(contractPath(schemaFile), 'utf-8')));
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
