import type { ChatMessage } from '../../hooks/useAgentChat';
import { isInProgress, type DocumentEntry } from './documentModel';

export type ThreadItem =
  | { kind: 'message'; key: string; at: number; message: ChatMessage }
  | { kind: 'upload'; key: string; at: number; doc: DocumentEntry }
  | { kind: 'document'; key: string; at: number; doc: DocumentEntry }
  | { kind: 'batch'; key: string; at: number; docs: DocumentEntry[] };

const batchesOf = (docs: DocumentEntry[]): Map<string, DocumentEntry[]> => {
  const batches = new Map<string, DocumentEntry[]>();
  docs.forEach((doc) => {
    if (doc.batchId) batches.set(doc.batchId, [...(batches.get(doc.batchId) ?? []), doc]);
  });
  return batches;
};

const batchItems = (docs: DocumentEntry[]): ThreadItem[] =>
  [...batchesOf(docs).entries()]
    .filter(([, batch]) => batch.length > 1 && !batch.some(isInProgress))
    .map(([batchId, batch]) => ({
      kind: 'batch' as const,
      key: `batch-${batchId}`,
      at: Math.max(...batch.map((doc) => doc.addedAt)) + 1,
      docs: batch,
    }));

export const buildThread = (messages: ChatMessage[], docs: DocumentEntry[]): ThreadItem[] => {
  const session = docs.filter((doc) => doc.batchId !== null);
  return [
    ...messages.map((message) => ({
      kind: 'message' as const,
      key: message.id,
      at: message.at,
      message,
    })),
    ...session.flatMap((doc) => [
      { kind: 'upload' as const, key: `upload-${doc.key}`, at: doc.addedAt, doc },
      { kind: 'document' as const, key: doc.key, at: doc.addedAt, doc },
    ]),
    ...batchItems(session),
  ].sort((a, b) => a.at - b.at);
};
