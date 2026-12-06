import type { SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import { SQS_DEFAULT_RECEIVE_COUNT } from '../constants/case-documents';
import type { Logger } from '../logging/logger';
import { parseOriginalObjectKey, type DocumentLocation } from '../repositories/case-document-keys';
import { parseDocumentsChanged } from '../schemas/document-message';
import { createdObjectKeys } from '../schemas/s3-event';
import {
  processCaseDocument,
  type ProcessDocumentDeps,
  type ProcessDocumentOutcome,
} from '../services/case-documents/process-case-document';
import type { UpdateOutcome } from '../services/report-updates/update-report-from-documents';

export interface DocumentExtractorHandlerOptions {
  bucket: string;
  documentsPrefix: string;
}

export type ExtractorDeps = Omit<ProcessDocumentDeps, 'logger'> & {
  updateReport: (settlementId: string) => Promise<UpdateOutcome>;
};

const OUTCOMES_THAT_UPDATE_REPORT: ProcessDocumentOutcome[] = ['ready', 'skipped'];

const receiveCount = (record: SQSRecord): number =>
  Number(record.attributes?.ApproximateReceiveCount ?? SQS_DEFAULT_RECEIVE_COUNT);

const locationsIn = (
  record: SQSRecord,
  options: DocumentExtractorHandlerOptions,
): DocumentLocation[] =>
  createdObjectKeys(record.body, options.bucket).flatMap((key) => {
    const location = parseOriginalObjectKey(options.documentsPrefix, key);
    return location ? [location] : [];
  });

const refreshReport = async (
  location: DocumentLocation,
  updateReport: ExtractorDeps['updateReport'],
  logger: Logger,
): Promise<void> => {
  const result = await updateReport(location.settlementId);
  logger.info('report_refreshed_after_document', {
    settlement_id: location.settlementId,
    document_id: location.documentId,
    outcome: result.outcome,
  });
};

const refreshAfterChange = async (
  settlementId: string,
  updateReport: ExtractorDeps['updateReport'],
  logger: Logger,
): Promise<void> => {
  const result = await updateReport(settlementId);
  logger.info('report_refreshed_after_documents_changed', {
    settlement_id: settlementId,
    outcome: result.outcome,
  });
};

export const createDocumentExtractorHandler =
  (
    { updateReport, ...processDeps }: ExtractorDeps,
    logger: Logger,
    options: DocumentExtractorHandlerOptions,
  ) =>
  async (event: SQSEvent): Promise<SQSBatchResponse> => {
    const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];
    for (const record of event.Records) {
      const recordLogger = logger.child({ trace_id: record.messageId });
      const changed = parseDocumentsChanged(record.body);
      const locations = changed ? [] : locationsIn(record, options);
      if (!changed && locations.length === 0) {
        recordLogger.info('document_event_ignored');
        continue;
      }
      try {
        if (changed) {
          await refreshAfterChange(changed.settlement_id, updateReport, recordLogger);
        }
        for (const location of locations) {
          const outcome = await processCaseDocument(
            location,
            { traceId: record.messageId, receiveCount: receiveCount(record) },
            { ...processDeps, logger: recordLogger },
          );
          if (OUTCOMES_THAT_UPDATE_REPORT.includes(outcome)) {
            await refreshReport(location, updateReport, recordLogger);
          }
        }
      } catch (error) {
        recordLogger.error('document_extractor_error', {
          error: error instanceof Error ? error.name : 'unknown',
        });
        batchItemFailures.push({ itemIdentifier: record.messageId });
      }
    }
    return { batchItemFailures };
  };
