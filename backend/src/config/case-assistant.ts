import { readRequiredKeys } from './env';

const KEYS = [
  'ANTHROPIC_MODEL_ASSISTANT',
  'ANTHROPIC_BASE_URL',
  'ANTHROPIC_API_KEY_PARAMETER_NAME',
  'CASE_DOCUMENTS_TABLE_NAME',
] as const;

export interface CaseAssistantConfig {
  model: string;
  anthropicBaseUrl: string;
  anthropicKeyParameterName: string;
  caseDocumentsTableName: string;
}

export const loadCaseAssistantConfig = (
  env: NodeJS.ProcessEnv = process.env,
): CaseAssistantConfig => {
  const values = readRequiredKeys(env, KEYS);
  return {
    model: values.ANTHROPIC_MODEL_ASSISTANT,
    anthropicBaseUrl: values.ANTHROPIC_BASE_URL,
    anthropicKeyParameterName: values.ANTHROPIC_API_KEY_PARAMETER_NAME,
    caseDocumentsTableName: values.CASE_DOCUMENTS_TABLE_NAME,
  };
};
