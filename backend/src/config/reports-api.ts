import { positiveInteger, readRequiredKeys } from './env';

const KEYS = [
  'REPORTS_TABLE_NAME',
  'REPORTS_SETTLEMENT_INDEX_NAME',
  'REPORTS_QUERY_PAGE_SIZE',
  'ARTIFACTS_BUCKET_NAME',
  'REPORTS_PREFIX',
  'AGENT_RUNS_PREFIX',
  'STEP_CONFIRMATIONS_PREFIX',
  'REPORT_QUEUE_URL',
  'REPORT_RUN_STALE_SECONDS',
  'REPORT_STALE_MARGIN_SECONDS',
  'REPORT_PENDING_REQUEUE_SECONDS',
] as const;

export interface ReportsApiConfig {
  reportsTableName: string;
  settlementIndexName: string;
  queryPageSize: number;
  artifactsBucketName: string;
  reportsPrefix: string;
  agentRunsPrefix: string;
  stepConfirmationsPrefix: string;
  reportQueueUrl: string;
  runStaleSeconds: number;
  staleMarginSeconds: number;
  pendingRequeueSeconds: number;
}

export const loadReportsApiConfig = (env: NodeJS.ProcessEnv = process.env): ReportsApiConfig => {
  const values = readRequiredKeys(env, KEYS);
  return {
    reportsTableName: values.REPORTS_TABLE_NAME,
    settlementIndexName: values.REPORTS_SETTLEMENT_INDEX_NAME,
    queryPageSize: positiveInteger('REPORTS_QUERY_PAGE_SIZE', values.REPORTS_QUERY_PAGE_SIZE),
    artifactsBucketName: values.ARTIFACTS_BUCKET_NAME,
    reportsPrefix: values.REPORTS_PREFIX,
    agentRunsPrefix: values.AGENT_RUNS_PREFIX,
    stepConfirmationsPrefix: values.STEP_CONFIRMATIONS_PREFIX,
    reportQueueUrl: values.REPORT_QUEUE_URL,
    runStaleSeconds: positiveInteger('REPORT_RUN_STALE_SECONDS', values.REPORT_RUN_STALE_SECONDS),
    staleMarginSeconds: positiveInteger(
      'REPORT_STALE_MARGIN_SECONDS',
      values.REPORT_STALE_MARGIN_SECONDS,
    ),
    pendingRequeueSeconds: positiveInteger(
      'REPORT_PENDING_REQUEUE_SECONDS',
      values.REPORT_PENDING_REQUEUE_SECONDS,
    ),
  };
};
