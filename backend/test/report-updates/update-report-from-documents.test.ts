import type { CaseDocument, Report } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../../src/logging/logger';
import type { StoredJob } from '../../src/repositories/report-jobs-repository';
import {
  StaleWriteError,
  type VersionedObjectStore,
} from '../../src/repositories/versioned-object-store';
import { updateReportFromDocuments } from '../../src/services/report-updates/update-report-from-documents';
import {
  baseReport,
  CIP_STEP,
  knownSources,
  LATER,
  reviewed,
  SETTLEMENT_ID,
  stepById,
} from './fixtures';

const PREFIX = 'reports/';
const REPORT_ID = 'report-1';

const memoryStore = (initial: Report, conflicts = 0) => {
  let value: unknown = initial;
  let version = 1;
  let pendingConflicts = conflicts;
  const writes: unknown[] = [];
  const store: VersionedObjectStore = {
    getJsonVersioned: async () => ({ value: structuredClone(value), etag: `v${version}` }),
    putJsonIfMatch: async (key, next, etag) => {
      if (pendingConflicts > 0) {
        pendingConflicts -= 1;
        version += 1;
        throw new StaleWriteError(key);
      }
      if (etag !== `v${version}`) {
        throw new StaleWriteError(key);
      }
      value = next;
      version += 1;
      writes.push(next);
    },
  };
  return { store, writes, current: () => value as Report };
};

const job = (status: StoredJob['status']): StoredJob =>
  ({ report_id: REPORT_ID, settlement_id: SETTLEMENT_ID, status }) as StoredJob;

const cipDocument = (): CaseDocument =>
  ({
    document_id: 'cip-1',
    series_id: 'cip-1',
    version: 1,
    settlement_id: SETTLEMENT_ID,
    status: 'ready',
    source_id: `uploaded_document:${SETTLEMENT_ID}-cip-1`,
    review: reviewed('cip-1', 'meets_with_observations', [CIP_STEP]).review,
  }) as CaseDocument;

const deps = (store: VersionedObjectStore, status: StoredJob['status'] = 'done') => {
  const lines: string[] = [];
  return {
    lines,
    deps: {
      jobs: { latestForSettlement: async () => job(status) },
      documents: { listAllBySettlement: async () => [cipDocument()] },
      store,
      reportsPrefix: PREFIX,
      knownSources: async () => knownSources(),
      now: () => LATER,
      logger: createLogger({}, (line) => lines.push(line)),
    },
  };
};

describe('updateReportFromDocuments', () => {
  it('updates only the reviewed step, bumps the revision and logs the change', async () => {
    const memory = memoryStore({ ...baseReport(), id: REPORT_ID });
    const { deps: d, lines } = deps(memory.store);
    const result = await updateReportFromDocuments(SETTLEMENT_ID, d);
    expect(result).toMatchObject({ outcome: 'updated', revision: 2 });
    expect(stepById(memory.current(), CIP_STEP).status).toBe('at_risk');
    expect(memory.current().generated_at).toBe(baseReport().generated_at);
    expect(lines.some((line) => line.includes('"event":"report_step_updated"'))).toBe(true);
  });

  it('does not write again when nothing changed', async () => {
    const memory = memoryStore({ ...baseReport(), id: REPORT_ID });
    const { deps: d } = deps(memory.store);
    await updateReportFromDocuments(SETTLEMENT_ID, d);
    const second = await updateReportFromDocuments(SETTLEMENT_ID, d);
    expect(second.outcome).toBe('unchanged');
    expect(memory.writes).toHaveLength(1);
  });

  it('rereads and retries when another writer changed the report in between', async () => {
    const memory = memoryStore({ ...baseReport(), id: REPORT_ID }, 1);
    const { deps: d, lines } = deps(memory.store);
    const result = await updateReportFromDocuments(SETTLEMENT_ID, d);
    expect(result.outcome).toBe('updated');
    expect(lines.some((line) => line.includes('report_update_retried'))).toBe(true);
  });

  it('gives up after the configured attempts instead of overwriting', async () => {
    const memory = memoryStore({ ...baseReport(), id: REPORT_ID }, 10);
    const { deps: d } = deps(memory.store);
    await expect(updateReportFromDocuments(SETTLEMENT_ID, d)).rejects.toBeInstanceOf(
      StaleWriteError,
    );
    expect(memory.writes).toHaveLength(0);
  });

  it('leaves a running job alone: the worker applies the verdicts when it finishes', async () => {
    const memory = memoryStore({ ...baseReport(), id: REPORT_ID });
    const { deps: d } = deps(memory.store, 'running');
    expect(await updateReportFromDocuments(SETTLEMENT_ID, d)).toEqual({ outcome: 'no_report' });
    expect(memory.writes).toHaveLength(0);
  });

  it('restores the step and prunes the source once the document is retired, then stays quiet', async () => {
    const memory = memoryStore({ ...baseReport(), id: REPORT_ID });
    const { deps: d } = deps(memory.store);
    await updateReportFromDocuments(SETTLEMENT_ID, d);
    const retired = {
      ...cipDocument(),
      retired_at: LATER.toISOString(),
      retired_reason: 'removed' as const,
    };
    const afterRemoval = { ...d, documents: { listAllBySettlement: async () => [retired] } };
    const result = await updateReportFromDocuments(SETTLEMENT_ID, afterRemoval);
    expect(result).toMatchObject({ outcome: 'updated', revision: 3 });
    const report = memory.current();
    expect(stepById(report, CIP_STEP).status).toBe(stepById(baseReport(), CIP_STEP).status);
    expect(report.sources.some((source) => source.id === retired.source_id)).toBe(false);
    expect((await updateReportFromDocuments(SETTLEMENT_ID, afterRemoval)).outcome).toBe(
      'unchanged',
    );
    expect(memory.writes).toHaveLength(2);
  });
});
