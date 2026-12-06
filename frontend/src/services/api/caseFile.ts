import type {
  AgentRun,
  ApiError,
  ReportJob,
  ReportRequest,
  VoiceQueryRequest,
  VoiceQueryResponse,
} from '@hif/contracts';
import { config } from '../../config';
import { API_PATHS } from '../../constants/caseFile';
import { REQUEST_TIMEOUT_MS } from '../../constants/network';
import { mockCaseFileApi } from './caseFileMock';

export type CaseDocument = {
  id: string;
  name: string;
  sizeBytes: number;
  status: 'uploading' | 'uploaded' | 'failed';
};

export type CaseFileApi = {
  getReportJob: (settlementId: string) => Promise<ReportJob | null>;
  createReport: (request: ReportRequest) => Promise<ReportJob>;
  getAgentRun: (runId: string) => Promise<AgentRun>;
  askAgent: (request: VoiceQueryRequest) => Promise<VoiceQueryResponse>;
  uploadDocument: (settlementId: string, file: File) => Promise<CaseDocument>;
};

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiError | null,
  ) {
    super(body?.message ?? `Request failed with status ${status}`);
  }
}

const HTTP_NOT_FOUND = 404;

const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${config.apiBaseUrl}${path}`, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new ApiRequestError(response.status, body);
  }
  return (await response.json()) as T;
};

const postJson = <T>(path: string, body: unknown, idempotencyKey?: string) =>
  request<T>(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify(body),
  });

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
  uploadDocument: async (settlementId, file) => {
    const form = new FormData();
    form.append('file', file);
    return request<CaseDocument>(API_PATHS.documents(settlementId), {
      method: 'POST',
      body: form,
    });
  },
};

export const isMockApi = config.apiBaseUrl === '';

export const caseFileApi: CaseFileApi = isMockApi ? mockCaseFileApi : httpCaseFileApi;
