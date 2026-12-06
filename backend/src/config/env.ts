export const readRequiredKeys = <Key extends string>(
  env: NodeJS.ProcessEnv,
  keys: readonly Key[],
): Record<Key, string> => {
  const missing = keys.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
  return Object.fromEntries(keys.map((key) => [key, env[key] as string])) as Record<Key, string>;
};

export const positiveInteger = (key: string, raw: string): number => {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${key} must be a positive integer`);
  }
  return value;
};
