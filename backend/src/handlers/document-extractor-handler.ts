import type { SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import { SQS_DEFAULT_RECEIVE_COUNT } from '../constants/case-documents';
import type { Logger } from '../logging/logger';
import { parseOriginalObjectKey, type DocumentLocation } from '../repositories/case-document-keys';
import { createdObjectKeys } from '../schemas/s3-event';
import {
  processCaseDocument,
  type ProcessDocumentDeps,
} from '../services/case-documents/process-case-document';

export interface DocumentExtractorHandlerOptions {
  bucket: string;
  documentsPrefix: string;
}

export type ExtractorDeps = Omit<ProcessDocumentDeps, 'logger'>;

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

export const createDocumentExtractorHandler =
  (deps: ExtractorDeps, logger: Logger, options: DocumentExtractorHandlerOptions) =>
  async (event: SQSEvent): Promise<SQSBatchResponse> => {
    const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];
    for (const record of event.Records) {
      const recordLogger = logger.child({ trace_id: record.messageId });
      const locations = locationsIn(record, options);
      if (locations.length === 0) {
        recordLogger.info('document_event_ignored');
        continue;
      }
      try {
        for (const location of locations) {
          await processCaseDocument(
            location,
            { traceId: record.messageId, receiveCount: receiveCount(record) },
            { ...deps, logger: recordLogger },
          );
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
