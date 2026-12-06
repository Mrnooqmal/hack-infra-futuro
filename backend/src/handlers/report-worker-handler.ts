import type { SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import type { Logger } from '../logging/logger';
import { reportMessageSchema } from '../schemas/report-message';
import {
  processReportJob,
  type ProcessJobDeps,
} from '../services/report-worker/process-report-job';

export type DeadlineReader = () => number;

export interface WorkerHandlerOptions {
  busyMaxReceives: number;
}

const parseMessage = (record: SQSRecord) => {
  try {
    const parsed = reportMessageSchema.safeParse(JSON.parse(record.body));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

const receiveCount = (record: SQSRecord): number =>
  Number(record.attributes?.ApproximateReceiveCount ?? 1);

const requeueWhileBusy = (
  record: SQSRecord,
  options: WorkerHandlerOptions,
  logger: Logger,
  failures: SQSBatchResponse['batchItemFailures'],
): void => {
  if (receiveCount(record) >= options.busyMaxReceives) {
    logger.error('report_message_busy_dropped', { receives: receiveCount(record) });
    return;
  }
  failures.push({ itemIdentifier: record.messageId });
};

export const createReportWorkerHandler =
  (deps: ProcessJobDeps, logger: Logger, options: WorkerHandlerOptions) =>
  async (event: SQSEvent, deadlineMs: DeadlineReader): Promise<SQSBatchResponse> => {
    const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];
    for (const record of event.Records) {
      const recordLogger = logger.child({ trace_id: record.messageId });
      const message = parseMessage(record);
      if (!message) {
        recordLogger.error('report_message_invalid');
        continue;
      }
      try {
        const outcome = await processReportJob(
          message,
          { traceId: record.messageId, deadlineMs: deadlineMs() },
          { ...deps, logger: recordLogger },
        );
        if (outcome === 'busy') {
          requeueWhileBusy(record, options, recordLogger, batchItemFailures);
        }
      } catch (error) {
        recordLogger.error('report_message_retry', {
          error: error instanceof Error ? error.name : 'unknown',
        });
        batchItemFailures.push({ itemIdentifier: record.messageId });
      }
    }
    return { batchItemFailures };
  };
