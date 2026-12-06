import { loadAgentConfig, type AgentConfig } from './agent';
import { positiveInteger, readRequiredKeys } from './env';

const KEYS = [
  'REPORTS_TABLE_NAME',
  'ARTIFACTS_BUCKET_NAME',
  'REPORTS_PREFIX',
  'AGENT_RUNS_PREFIX',
  'STEP_CONFIRMATIONS_PREFIX',
  'PUBLISHED_DATA_BUCKET_NAME',
  'PUBLISHED_DATA_PREFIX',
  'REPORT_RUN_STALE_SECONDS',
  'REPORT_BUSY_MAX_RECEIVES',
  'CROMA_BASE_URL',
  'CROMA_API_KEY_PARAMETER_NAME',
  'LEY_CHILE_CACHE_DIR',
  'CASE_FILE_PROMPT_PATH',
] as const;

export interface ReportWorkerConfig {
  reportsTableName: string;
  artifactsBucketName: string;
  reportsPrefix: string;
  agentRunsPrefix: string;
  stepConfirmationsPrefix: string;
  publishedDataBucketName: string;
  publishedDataPrefix: string;
  runStaleSeconds: number;
  busyMaxReceives: number;
  cromaBaseUrl: string;
  cromaApiKeyParameterName: string;
  leyChileCacheDir: string;
  systemPromptPath: string;
  agent: AgentConfig;
}

export const loadReportWorkerConfig = (
  env: NodeJS.ProcessEnv = process.env,
): ReportWorkerConfig => {
  const values = readRequiredKeys(env, KEYS);
  return {
    reportsTableName: values.REPORTS_TABLE_NAME,
    artifactsBucketName: values.ARTIFACTS_BUCKET_NAME,
    reportsPrefix: values.REPORTS_PREFIX,
    agentRunsPrefix: values.AGENT_RUNS_PREFIX,
    stepConfirmationsPrefix: values.STEP_CONFIRMATIONS_PREFIX,
    publishedDataBucketName: values.PUBLISHED_DATA_BUCKET_NAME,
    publishedDataPrefix: values.PUBLISHED_DATA_PREFIX,
    runStaleSeconds: positiveInteger('REPORT_RUN_STALE_SECONDS', values.REPORT_RUN_STALE_SECONDS),
    busyMaxReceives: positiveInteger('REPORT_BUSY_MAX_RECEIVES', values.REPORT_BUSY_MAX_RECEIVES),
    cromaBaseUrl: values.CROMA_BASE_URL,
    cromaApiKeyParameterName: values.CROMA_API_KEY_PARAMETER_NAME,
    leyChileCacheDir: values.LEY_CHILE_CACHE_DIR,
    systemPromptPath: values.CASE_FILE_PROMPT_PATH,
    agent: loadAgentConfig(env),
  };
};
