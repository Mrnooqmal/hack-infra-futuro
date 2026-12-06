import type { DecisionCreated, DecisionRecord, DecisionRequest } from '@hif/contracts';
import { contentHash } from '../../components/decision/contentHash';
import { config } from '../../config';
import { API_PATHS } from '../../constants/caseFile';
import { postJson, request } from './http';

type DecisionsApi = {
  createDecision: (body: DecisionRequest, idempotencyKey: string) => Promise<DecisionCreated>;
  getDecision: (id: string) => Promise<DecisionRecord>;
};

const httpDecisionsApi: DecisionsApi = {
  createDecision: (body, idempotencyKey) =>
    postJson<DecisionCreated>(API_PATHS.decisions, body, idempotencyKey),
  getDecision: (id) => request<DecisionRecord>(API_PATHS.decision(id)),
};

const mockRecords = new Map<string, DecisionRecord>();
const mockByKey = new Map<string, DecisionCreated>();

const mockDecisionsApi: DecisionsApi = {
  createDecision: async (body, idempotencyKey) => {
    const existing = mockByKey.get(idempotencyKey);
    if (existing) return existing;
    const created = {
      id: `decision-${crypto.randomUUID()}`,
      content_hash: await contentHash(body),
    };
    mockRecords.set(created.id, { ...body, ...created });
    mockByKey.set(idempotencyKey, created);
    return created;
  },
  getDecision: async (id) => {
    const record = mockRecords.get(id);
    if (!record) throw new Error(`Unknown decision ${id}`);
    return record;
  },
};

export const decisionsApi = config.caseFileMode === 'mock' ? mockDecisionsApi : httpDecisionsApi;
