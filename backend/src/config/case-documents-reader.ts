import { readRequiredKeys } from './env';

const KEYS = [
  'CASE_DOCUMENTS_TABLE_NAME',
  'ARTIFACTS_BUCKET_NAME',
  'CASE_DOCUMENTS_PREFIX',
] as const;

export interface CaseDocumentsReaderConfig {
  tableName: string;
  artifactsBucketName: string;
  documentsPrefix: string;
}

export const loadCaseDocumentsReaderConfig = (
  env: NodeJS.ProcessEnv = process.env,
): CaseDocumentsReaderConfig => {
  const values = readRequiredKeys(env, KEYS);
  return {
    tableName: values.CASE_DOCUMENTS_TABLE_NAME,
    artifactsBucketName: values.ARTIFACTS_BUCKET_NAME,
    documentsPrefix: values.CASE_DOCUMENTS_PREFIX,
  };
};
