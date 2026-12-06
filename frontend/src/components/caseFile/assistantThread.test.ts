import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../../hooks/useAgentChat';
import { buildThread } from './assistantThread';
import type { DocumentEntry } from './documentModel';

const doc = (over: Partial<DocumentEntry>): DocumentEntry => ({
  key: 'k',
  documentId: 'd',
  fileName: 'a.pdf',
  sizeBytes: 1,
  status: 'ready',
  problem: null,
  serverMessage: null,
  extraction: 'text',
  pages: 1,
  updatedAt: null,
  review: null,
  sourceId: null,
  stepId: null,
  batchId: 'b1',
  addedAt: 10,
  version: 1,
  replacesDocumentId: null,
  ...over,
});

const message = (id: string, at: number): ChatMessage => ({
  id,
  role: 'user',
  text: 'hola',
  sourceIds: [],
  status: 'sent',
  at,
});

describe('buildThread', () => {
  it('orders messages and session documents by time and leaves older documents out', () => {
    const thread = buildThread(
      [message('m1', 5), message('m2', 20)],
      [doc({ key: 'a', addedAt: 10 }), doc({ key: 'old', batchId: null, addedAt: 1 })],
    );
    expect(thread.map((item) => item.key)).toEqual(['m1', 'upload-a', 'a', 'm2']);
  });

  it('adds a batch summary once every document of the batch is done', () => {
    const docs = [doc({ key: 'a', addedAt: 10 }), doc({ key: 'b', addedAt: 11 })];
    expect(buildThread([], docs).map((item) => item.kind)).toEqual([
      'upload',
      'document',
      'upload',
      'document',
      'batch',
    ]);
    const pending = [doc({ key: 'a' }), doc({ key: 'b', status: 'processing' })];
    expect(buildThread([], pending).some((item) => item.kind === 'batch')).toBe(false);
  });

  it('shows each uploaded document as a sent message right before the agent reply', () => {
    const thread = buildThread([], [doc({ key: 'a', addedAt: 10 })]);
    expect(thread.map((item) => [item.kind, item.key])).toEqual([
      ['upload', 'upload-a'],
      ['document', 'a'],
    ]);
  });

  it('does not summarise a single document', () => {
    expect(buildThread([], [doc({})]).some((item) => item.kind === 'batch')).toBe(false);
  });
});
