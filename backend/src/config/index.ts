const REQUIRED_KEYS = ['APP_STAGE', 'ALLOWED_ORIGINS'] as const;

type RequiredKey = (typeof REQUIRED_KEYS)[number];

export interface AppConfig {
  stage: string;
  allowedOrigins: string[];
}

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

const parseList = (raw: string): string[] =>
  raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const loadConfig = (env: NodeJS.ProcessEnv): AppConfig => {
  const values = readRequired(env);
  return {
    stage: values.APP_STAGE,
    allowedOrigins: parseList(values.ALLOWED_ORIGINS),
  };
};

export const config = loadConfig(process.env);
