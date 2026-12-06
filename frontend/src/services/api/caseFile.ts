import type {
  AgentRun,
  CaseDocument,
  CaseDocumentList,
  DocumentUploadRequest,
  DocumentUploadTicket,
  ReportJob,
  ReportRequest,
  StepConfirmation,
  StepConfirmationRequest,
  VoiceQueryRequest,
  VoiceQueryResponse,
} from '@hif/contracts';
import { config } from '../../config';
import { API_PATHS, DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { mockCaseFileApi, withMockUpdates } from './caseFileMock';
import { ApiRequestError, postJson, request } from './http';

export { ApiRequestError };
import { getPregeneratedAgentRun, getPregeneratedReport } from './staticData';

export type CaseFileApi = {
  getReportJob: (settlementId: string) => Promise<ReportJob | null>;
  createReport: (request: ReportRequest) => Promise<ReportJob>;
  getAgentRun: (runId: string) => Promise<AgentRun>;
  askAgent: (request: VoiceQueryRequest) => Promise<VoiceQueryResponse>;
  listDocuments: (settlementId: string) => Promise<CaseDocument[]>;
  registerDocument: (
    settlementId: string,
    body: DocumentUploadRequest,
  ) => Promise<DocumentUploadTicket>;
  putDocument: (ticket: DocumentUploadTicket, file: File) => Promise<void>;
  confirmStep: (
    settlementId: string,
    stepId: string,
    body: StepConfirmationRequest,
    idempotencyKey: string,
  ) => Promise<StepConfirmation>;
  retireDocument: (settlementId: string, documentId: string) => Promise<void>;
  listDocumentVersions: (settlementId: string, documentId: string) => Promise<CaseDocument[]>;
};

const HTTP_NOT_FOUND = 404;

const httpCaseFileApi: CaseFileApi = {
  getReportJob: async (settlementId) => {
    try {
      return await request<ReportJob>(API_PATHS.report(settlementId));
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === HTTP_NOT_FOUND) return null;
      throw error;
    }
  },
  createReport: (body) => postJson<ReportJob>(API_PATHS.reports, body, crypto.randomUUID()),
  getAgentRun: (runId) => request<AgentRun>(API_PATHS.agentRun(runId)),
  askAgent: (body) => postJson<VoiceQueryResponse>(API_PATHS.voiceQuery, body),
  listDocuments: async (settlementId) =>
    (await request<CaseDocumentList>(API_PATHS.documents(settlementId))).documents,
  registerDocument: (settlementId, body) =>
    postJson<DocumentUploadTicket>(API_PATHS.documents(settlementId), body, crypto.randomUUID()),
  putDocument: async (ticket, file) => {
    const response = await fetch(ticket.upload_url, {
      method: 'PUT',
      headers: ticket.upload_headers,
      body: file,
      signal: AbortSignal.timeout(DOCUMENT_UPLOAD.putTimeoutMs),
    });
    if (!response.ok) throw new ApiRequestError(response.status, null);
  },
  retireDocument: async (settlementId, documentId) => {
    await request<unknown>(API_PATHS.document(settlementId, documentId), { method: 'DELETE' });
  },
  listDocumentVersions: async (settlementId, documentId) => {
    const body = await request<{ documents?: CaseDocument[]; versions?: CaseDocument[] }>(
      API_PATHS.documentVersions(settlementId, documentId),
    );
    return body.versions ?? body.documents ?? [];
  },
  confirmStep: (settlementId, stepId, body, idempotencyKey) =>
    postJson<StepConfirmation>(
      API_PATHS.stepConfirmations(settlementId, stepId),
      body,
      idempotencyKey,
    ),
};

export const isMockApi = config.caseFileMode === 'mock';

const primaryApi: CaseFileApi = isMockApi ? mockCaseFileApi : httpCaseFileApi;

const pregeneratedJob = async (settlementId: string): Promise<ReportJob | null> => {
  const report = await getPregeneratedReport(settlementId);
  if (!report) return null;
  return {
    report_id: report.id,
    settlement_id: report.settlement_id,
    land_id: report.land_id ?? null,
    status: 'done',
    report,
    created_at: report.generated_at,
    updated_at: report.generated_at,
    agent_run_id: report.agent_run_id,
  };
};

const withFallback = async <T>(
  primary: () => Promise<T | null>,
  fallback: () => Promise<T | null>,
): Promise<T | null> => {
  try {
    const result = await primary();
    if (result) return result;
  } catch (error) {
    const backup = await fallback();
    if (backup) return backup;
    throw error;
  }
  return fallback();
};

export const caseFileApi: CaseFileApi = {
  ...primaryApi,
  getReportJob: async (settlementId) => {
    const job = await withFallback(
      () => primaryApi.getReportJob(settlementId),
      () => pregeneratedJob(settlementId),
    );
    const settled = job?.status !== 'failed' ? job : ((await pregeneratedJob(settlementId)) ?? job);
    return isMockApi && settled ? withMockUpdates(settled) : settled;
  },
  getAgentRun: async (runId) => {
    const run = await withFallback(
      () => primaryApi.getAgentRun(runId),
      () => getPregeneratedAgentRun(runId),
    );
    if (!run) throw new Error(`Agent run ${runId} not found`);
    return run;
  },
};
