import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const REQUIRED_KEYS = ['CROMA_API_KEY', 'CROMA_BASE_URL'] as const;

type RequiredKey = (typeof REQUIRED_KEYS)[number];

export interface PipelineConfig {
  repoRoot: string;
  cromaApiKey: string;
  cromaBaseUrl: string;
}

const repoRoot = resolve(import.meta.dirname, '..', '..', '..', '..');

const loadDotEnv = (root: string): void => {
  const envFile = resolve(root, '.env');
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
};

const readRequired = (env: NodeJS.ProcessEnv): Record<RequiredKey, string> => {
  const missing = REQUIRED_KEYS.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
  return Object.fromEntries(REQUIRED_KEYS.map((key) => [key, env[key] as string])) as Record<
    RequiredKey,
    string
  >;
};

const loadConfig = (): PipelineConfig => {
  loadDotEnv(repoRoot);
  const values = readRequired(process.env);
  return {
    repoRoot,
    cromaApiKey: values.CROMA_API_KEY,
    cromaBaseUrl: values.CROMA_BASE_URL,
  };
};

let cached: PipelineConfig | undefined;

export const getConfig = (): PipelineConfig => {
  cached ??= loadConfig();
  return cached;
};

export const getRepoRoot = (): string => repoRoot;
