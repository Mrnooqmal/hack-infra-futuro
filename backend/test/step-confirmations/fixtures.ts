import type { Report, StepConfirmation } from '@hif/contracts';
import { vi } from 'vitest';
import { buildStepConfirmationRoutes } from '../../src/handlers/step-confirmations-routes';
import { createApiHandler } from '../../src/handlers/api-router';
import { createLogger } from '../../src/logging/logger';
import type { StoredJob } from '../../src/repositories/report-jobs-repository';
import {
  StaleWriteError,
  type VersionedObjectStore,
} from '../../src/repositories/versioned-object-store';
import { apiEvent } from '../reports/fixtures/events';
import { baseReport, SETTLEMENT_ID } from '../report-updates/fixtures';

export const REPORT_ID = 'report-1';
export const PREFIX = 'reports/';
export const ROLE = 'Encargado de suelo, SERVIU Valparaíso';
export const NOTE = 'Nota interna con detalle reservado';
export const NOW = new Date('2026-12-06T15:00:00.000Z');
export const CIP_STEP = 'confirm_residential_use';
export const RISK_STEP = 'building_permit';

export interface BuildOptions {
  report?: Report;
  job?: StoredJob | null;
  conflicts?: number;
}

export const buildApi = (options: BuildOptions = {}) => {
  let report: unknown = options.report ?? { ...baseReport(), id: REPORT_ID };
  let version = 1;
  let pendingConflicts = options.conflicts ?? 0;
  const writes: unknown[] = [];
  const records = new Map<string, StepConfirmation>();
  const logLines: string[] = [];
  const store: VersionedObjectStore = {
    getJsonVersioned: async () => ({ value: structuredClone(report), etag: `v${version}` }),
    putJsonIfMatch: async (key, next, etag) => {
      if (pendingConflicts > 0) {
        pendingConflicts -= 1;
        version += 1;
        throw new StaleWriteError(key);
      }
      if (etag !== `v${version}`) {
        throw new StaleWriteError(key);
      }
      report = structuredClone(next);
      version += 1;
      writes.push(next);
    },
  };
  const job =
    options.job === undefined
      ? ({ report_id: REPORT_ID, settlement_id: SETTLEMENT_ID, status: 'done' } as StoredJob)
      : options.job;
  const confirmations = {
    get: vi.fn(async (_settlementId: string, id: string) =>
      structuredClone(records.get(id) ?? null),
    ),
    putIfAbsent: vi.fn(async (record: StepConfirmation) => {
      if (records.has(record.id)) {
        return false;
      }
      records.set(record.id, structuredClone(record));
      return true;
    }),
    listBySettlement: vi.fn(async () => [...records.values()]),
  };
  const handler = createApiHandler(
    buildStepConfirmationRoutes({
      jobs: { latestForSettlement: async () => job },
      confirmations,
      store,
      reportsPrefix: PREFIX,
      now: () => NOW,
    }),
    createLogger({}, (line) => logLines.push(line)),
  );
  return {
    handler,
    records,
    writes,
    logLines,
    confirmations,
    current: () => report as Report,
  };
};

export const post = (
  body: unknown,
  options: { key?: string | null; settlementId?: string; stepId?: string } = {},
) =>
  apiEvent({
    routeKey: 'POST /api/reports/{settlementId}/steps/{stepId}/confirmations',
    body,
    headers: options.key === null ? {} : { 'idempotency-key': options.key ?? 'llave-1' },
    pathParameters: {
      settlementId: options.settlementId ?? SETTLEMENT_ID,
      stepId: options.stepId ?? CIP_STEP,
    },
  });

export const confirmBody = (extra: Record<string, unknown> = {}) => ({
  decision: 'confirm',
  confirmed_by_role: ROLE,
  ...extra,
});
