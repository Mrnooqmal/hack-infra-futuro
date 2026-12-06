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
  (import.meta.env as Record<string, string | undefined>)[key] ?? '';

const CASE_FILE_MODES = ['api', 'mock'] as const;

type CaseFileMode = (typeof CASE_FILE_MODES)[number];

const readCaseFileMode = (): CaseFileMode => {
  const value = readOptional('VITE_CASE_FILE_MODE') || 'mock';
  if (!CASE_FILE_MODES.includes(value as CaseFileMode)) {
    throw new Error(
      `Invalid VITE_CASE_FILE_MODE: ${value}. Use one of ${CASE_FILE_MODES.join(', ')}`,
    );
  }
  return value as CaseFileMode;
};

const CASE_LAYOUTS = ['focus', 'classic'] as const;

export type CaseLayout = (typeof CASE_LAYOUTS)[number];

const readCaseLayout = (): CaseLayout => {
  const value = readOptional('VITE_CASE_LAYOUT') || 'focus';
  if (!CASE_LAYOUTS.includes(value as CaseLayout)) {
    throw new Error(`Invalid VITE_CASE_LAYOUT: ${value}. Use one of ${CASE_LAYOUTS.join(', ')}`);
  }
  return value as CaseLayout;
};

export const config = {
  dataBaseUrl: env.VITE_DATA_BASE_URL.replace(/\/$/, ''),
  mapStyleUrl: env.VITE_MAP_STYLE_URL,
  apiBaseUrl: readOptional('VITE_API_BASE_URL').replace(/\/$/, ''),
  caseFileMode: readCaseFileMode(),
  caseLayout: readCaseLayout(),
} as const;

export const isFocusLayout = config.caseLayout === 'focus';
