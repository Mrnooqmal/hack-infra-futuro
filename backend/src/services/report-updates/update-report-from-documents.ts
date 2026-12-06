import type { Report, Source } from '@hif/contracts';
import { OBJECT_EXTENSION, STEP_UPDATE_MAX_ATTEMPTS } from '../../constants/reports';
import type { Logger } from '../../logging/logger';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import type { ReportJobsQuery } from '../../repositories/report-jobs-repository';
import {
  StaleWriteError,
  type VersionedObjectStore,
} from '../../repositories/versioned-object-store';
import { isActiveDocument } from '../../repositories/document-lifecycle';
import { checkContract } from '../../schemas/contracts';
import { unresolvedSourceIds } from '../report-worker/report-assembler';
import { reviewedDocuments, type StepChange } from './document-verdicts';
import { refreshReport } from './finalize-report';

export interface RefreshStoredReportDeps {
  documents: Pick<CaseDocumentsRepository, 'listAllBySettlement'>;
  store: VersionedObjectStore;
  reportsPrefix: string;
  knownSources: () => Promise<Source[]>;
  now: () => Date;
  logger: Logger;
}

export interface UpdateReportDeps extends RefreshStoredReportDeps {
  jobs: ReportJobsQuery;
}

export type UpdateOutcome =
  | { outcome: 'no_report' }
  | { outcome: 'unchanged'; reportId: string }
  | { outcome: 'updated'; reportId: string; revision: number; changes: StepChange[] };

const DONE = 'done';

export const assertPublishable = (report: Report): void => {
  const check = checkContract('report', report);
  if (!check.valid) {
    throw new Error(`Report ${report.id} breaks report.schema.json: ${check.errors.join('; ')}`);
  }
  const unresolved = unresolvedSourceIds(report);
  if (unresolved.length > 0) {
    throw new Error(`Report ${report.id} cites unknown sources: ${unresolved.join(', ')}`);
  }
};

const logChanges = (report: Report, changes: StepChange[], logger: Logger): void =>
  changes.forEach((change) =>
    logger.info('report_step_updated', {
      report_id: report.id,
      revision: report.revision ?? null,
      step_order: change.order,
      step_id: change.stepId,
      from: change.from,
      to: change.to,
      document_id: change.documentId,
    }),
  );

const attempt = async (
  reportId: string,
  settlementId: string,
  deps: RefreshStoredReportDeps,
): Promise<UpdateOutcome> => {
  const key = `${deps.reportsPrefix}${reportId}${OBJECT_EXTENSION}`;
  const current = await deps.store.getJsonVersioned(key);
  if (!current) {
    return { outcome: 'no_report' };
  }
  const stored = await deps.documents.listAllBySettlement(settlementId);
  const { report, changes } = refreshReport({
    report: current.value as Report,
    documents: reviewedDocuments(stored.filter(isActiveDocument)),
    retiredSourceIds: stored
      .filter((document) => !isActiveDocument(document))
      .map((document) => document.source_id),
    knownSources: await deps.knownSources(),
    now: deps.now(),
  });
  if (changes.length === 0) {
    return { outcome: 'unchanged', reportId };
  }
  assertPublishable(report);
  await deps.store.putJsonIfMatch(key, report, current.etag);
  logChanges(report, changes, deps.logger);
  return { outcome: 'updated', reportId, revision: report.revision ?? 1, changes };
};

export const refreshStoredReport = async (
  reportId: string,
  settlementId: string,
  deps: RefreshStoredReportDeps,
): Promise<UpdateOutcome> => {
  for (let tries = 1; tries <= STEP_UPDATE_MAX_ATTEMPTS; tries += 1) {
    try {
      return await attempt(reportId, settlementId, deps);
    } catch (error) {
      if (!(error instanceof StaleWriteError) || tries === STEP_UPDATE_MAX_ATTEMPTS) {
        throw error;
      }
      deps.logger.info('report_update_retried', { report_id: reportId, attempt: tries });
    }
  }
  return { outcome: 'unchanged', reportId };
};

export const updateReportFromDocuments = async (
  settlementId: string,
  deps: UpdateReportDeps,
): Promise<UpdateOutcome> => {
  const job = await deps.jobs.latestForSettlement(settlementId);
  return job && job.status === DONE
    ? refreshStoredReport(job.report_id, settlementId, deps)
    : { outcome: 'no_report' };
};
