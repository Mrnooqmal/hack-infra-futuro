export const CASE_FILE_DEMO_CONFIG = 'case-file-demo.json';
export const PROCESSED_DIR = ['processed'] as const;
export const DEMO_CIP_AFTER_DIR = ['demo', 'cip-after'] as const;
export const AGENT_RUNS_SUBDIR = 'agent-runs';
export const CASE_FILE_DELIVERIES_SUBDIR = 'case-file-deliveries';
export const REPORTS_SUBDIR = 'reports';
export const AGENT_RUNS_DIR = [...PROCESSED_DIR, AGENT_RUNS_SUBDIR] as const;
export const CASE_FILE_DELIVERIES_DIR = [...PROCESSED_DIR, CASE_FILE_DELIVERIES_SUBDIR] as const;
export const CASE_FILE_SYSTEM_PROMPT = [
  'backend',
  'prompts',
  'case-file-agent',
  'system.md',
] as const;
export const AGENT_RUN_ID_PREFIX = 'agent-run';
export const REPORT_ID_PREFIX = 'report';
export const REPORTS_DIR = [...PROCESSED_DIR, REPORTS_SUBDIR] as const;
export const REPORT_SCHEMA = 'report.schema.json';
export const PREGENERATED = 'pregenerated';
export const STAY_TEMPLATE_PREFIX = 'stay_';
export const CASE_DOCUMENTS_CONFIG = 'case-documents.json';
export const CASE_DOCUMENTS_DIR = [...DEMO_CIP_AFTER_DIR, 'case-documents'] as const;
export const WITH_CASE_DOCUMENTS_FLAG = '--with-case-documents';
