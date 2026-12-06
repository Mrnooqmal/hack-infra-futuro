export const REPORT_POLL_INTERVAL_MS = 2000;

export const DOCUMENT_UPLOAD = {
  accept: '.pdf,.doc,.docx,.md,.txt,.png,.jpg,.jpeg',
  maxSizeBytes: 20 * 1024 * 1024,
} as const;

export const SPEECH_LANG = 'es-CL';

export const MOCK_AGENT = {
  stepIntervalMs: 1200,
  answerDelayMs: 900,
  uploadDelayMs: 800,
} as const;

export const API_PATHS = {
  reports: '/api/reports',
  report: (settlementId: string) => `/api/reports/${encodeURIComponent(settlementId)}`,
  agentRun: (runId: string) => `/api/agent-runs/${encodeURIComponent(runId)}`,
  voiceQuery: '/api/voice/query',
  decisions: '/api/decisions',
  decision: (id: string) => `/api/decisions/${encodeURIComponent(id)}`,
  documents: (settlementId: string) =>
    `/api/case-files/${encodeURIComponent(settlementId)}/documents`,
} as const;
