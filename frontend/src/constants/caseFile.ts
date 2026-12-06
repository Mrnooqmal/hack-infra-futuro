import type { DocumentUploadRequest } from '@hif/contracts';

export const REPORT_POLL_INTERVAL_MS = 2000;

export const REPORT_UPDATE_ATTEMPTS = 8;

export const DOCUMENT_CONTENT_TYPES: Record<string, DocumentUploadRequest['content_type']> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
};

export const DOCUMENT_UPLOAD = {
  accept: Object.keys(DOCUMENT_CONTENT_TYPES).join(','),
  maxSizeBytes: 10 * 1024 * 1024,
  putTimeoutMs: 120000,
  pollIntervalMs: 2000,
  maxPollAttempts: 90,
} as const;

export const SPEECH_LANG = 'es-CL';

export const CASE_FILE_FEATURES = {
  agentChat: true,
  stepConfirmation: true,
} as const;

export const MOCK_AGENT = {
  stepIntervalMs: 1200,
  answerDelayMs: 900,
  uploadDelayMs: 800,
  documentProcessingMs: 3000,
  uploadTicketTtlMs: 15 * 60 * 1000,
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
  document: (settlementId: string, documentId: string) =>
    `/api/case-files/${encodeURIComponent(settlementId)}/documents/${encodeURIComponent(documentId)}`,
  documentVersions: (settlementId: string, documentId: string) =>
    `/api/case-files/${encodeURIComponent(settlementId)}/documents/${encodeURIComponent(documentId)}/versions`,
  stepConfirmations: (settlementId: string, stepId: string) =>
    `/api/reports/${encodeURIComponent(settlementId)}/steps/${encodeURIComponent(stepId)}/confirmations`,
} as const;

export const STEP_CONFIRMATION_SOURCE_PREFIX = 'manual:step-confirmation:';
