const REQUIRED_KEYS = ['VITE_DATA_BASE_URL', 'VITE_MAP_STYLE_URL'] as const;

type RequiredKey = (typeof REQUIRED_KEYS)[number];

const readEnv = (): Record<RequiredKey, string> => {
  const env = import.meta.env as Record<string, string | undefined>;
  const missing = REQUIRED_KEYS.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
  return Object.fromEntries(REQUIRED_KEYS.map((key) => [key, env[key] as string])) as Record<
    RequiredKey,
    string
  >;
};

const env = readEnv();

const readOptional = (key: string) =>
  ((import.meta.env as Record<string, string | undefined>)[key] ?? '').replace(/\/$/, '');

export const config = {
  dataBaseUrl: env.VITE_DATA_BASE_URL.replace(/\/$/, ''),
  mapStyleUrl: env.VITE_MAP_STYLE_URL,
  apiBaseUrl: readOptional('VITE_API_BASE_URL'),
} as const;
