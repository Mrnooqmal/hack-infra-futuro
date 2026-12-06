import { SendMessageCommand, type SQSClient } from '@aws-sdk/client-sqs';
import type { ReportMessage } from '../../schemas/report-message';

export interface ReportQueue {
  enqueue: (message: ReportMessage) => Promise<void>;
}

export interface ReportQueueOptions {
  client: Pick<SQSClient, 'send'>;
  queueUrl: string;
}

export const createReportQueue = ({ client, queueUrl }: ReportQueueOptions): ReportQueue => ({
  enqueue: async (message) => {
    await client.send(
      new SendMessageCommand({ QueueUrl: queueUrl, MessageBody: JSON.stringify(message) }),
    );
  },
});
