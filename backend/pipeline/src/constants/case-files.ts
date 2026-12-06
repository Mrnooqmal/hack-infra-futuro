export const CASE_FILE_DEMO_CONFIG = 'case-file-demo.json';
export const AGENT_RUNS_DIR = ['processed', 'agent-runs'] as const;
export const CASE_FILE_DELIVERIES_DIR = ['processed', 'case-file-deliveries'] as const;
export const CASE_FILE_SYSTEM_PROMPT = [
  'backend',
  'prompts',
  'case-file-agent',
  'system.md',
] as const;
export const AGENT_RUN_ID_PREFIX = 'agent-run';
export const REPORT_ID_PREFIX = 'report';
export const REPORTS_DIR = ['processed', 'reports'] as const;
export const REPORT_SCHEMA = 'report.schema.json';
export const PREGENERATED = 'pregenerated';
export const STAY_TEMPLATE_PREFIX = 'stay_';
export const CASE_DOCUMENTS_CONFIG = 'case-documents.json';
export const CASE_DOCUMENTS_DIR = ['demo', 'case-documents'] as const;
export const WITH_CASE_DOCUMENTS_FLAG = '--with-case-documents';
export const DEMO_CIP_AFTER_DIR = ['demo', 'cip-after'] as const;
