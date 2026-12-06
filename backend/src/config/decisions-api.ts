import { readRequiredKeys } from './env';

const KEYS = ['DECISIONS_TABLE_NAME', 'DECISIONS_PREFIX', 'ARTIFACTS_BUCKET_NAME'] as const;

export interface DecisionsApiConfig {
  decisionsTableName: string;
  decisionsPrefix: string;
  artifactsBucketName: string;
}

export const loadDecisionsApiConfig = (
  env: NodeJS.ProcessEnv = process.env,
): DecisionsApiConfig => {
  const values = readRequiredKeys(env, KEYS);
  return {
    decisionsTableName: values.DECISIONS_TABLE_NAME,
    decisionsPrefix: values.DECISIONS_PREFIX,
    artifactsBucketName: values.ARTIFACTS_BUCKET_NAME,
  };
};
