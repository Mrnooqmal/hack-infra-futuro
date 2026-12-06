import { SendMessageCommand, type SQSClient } from '@aws-sdk/client-sqs';
import type { DocumentsChangedMessage } from '../../schemas/document-message';

export interface DocumentEventsQueue {
  notifyDocumentsChanged: (message: DocumentsChangedMessage) => Promise<void>;
}

export interface DocumentEventsQueueOptions {
  client: Pick<SQSClient, 'send'>;
  queueUrl: string;
}

export const createDocumentEventsQueue = ({
  client,
  queueUrl,
}: DocumentEventsQueueOptions): DocumentEventsQueue => ({
  notifyDocumentsChanged: async (message) => {
    await client.send(
      new SendMessageCommand({ QueueUrl: queueUrl, MessageBody: JSON.stringify(message) }),
    );
  },
});
