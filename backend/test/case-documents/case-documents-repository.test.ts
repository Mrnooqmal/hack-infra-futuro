import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it } from 'vitest';
import { createCaseDocumentsRepository } from '../../src/repositories/case-documents-repository';
import {
  cleanTextObjectKey,
  originalObjectKey,
  parseOriginalObjectKey,
} from '../../src/repositories/case-document-keys';
import { storedDocument } from './fixtures/api';

describe('case documents repository', () => {
  it('creates with a condition that fails when the document already exists', async () => {
    const sent: unknown[] = [];
    const repository = createCaseDocumentsRepository({
      client: {
        send: async (command: unknown) => {
          sent.push(command);
          throw new ConditionalCheckFailedException({ message: 'existe', $metadata: {} });
        },
      } as never,
      tableName: 'tabla',
    });
    expect(await repository.create(storedDocument())).toBe(false);
    const command = sent[0] as PutCommand;
    expect(command.input.ConditionExpression).toBe('attribute_not_exists(document_id)');
    expect(command.input.TableName).toBe('tabla');
  });

  it('propagates any other write error', async () => {
    const repository = createCaseDocumentsRepository({
      client: {
        send: async () => {
          throw new Error('acceso denegado');
        },
      } as never,
      tableName: 'tabla',
    });
    await expect(repository.create(storedDocument())).rejects.toThrow('acceso denegado');
  });

  it('reads every page of the settlement with consistent reads', async () => {
    const queries: QueryCommand[] = [];
    const pages = [
      { Items: [storedDocument({ document_id: 'a' })], LastEvaluatedKey: { document_id: 'a' } },
      { Items: [storedDocument({ document_id: 'b' })] },
    ];
    const repository = createCaseDocumentsRepository({
      client: {
        send: async (command: QueryCommand) => {
          queries.push(command);
          return pages[queries.length - 1];
        },
      } as never,
      tableName: 'tabla',
    });
    const documents = await repository.listBySettlement('campamento');
    expect(documents.map((document) => document.document_id)).toEqual(['a', 'b']);
    expect(queries[0]?.input.ConsistentRead).toBe(true);
    expect(queries[1]?.input.ExclusiveStartKey).toEqual({ document_id: 'a' });
  });
});

describe('case document object keys', () => {
  it('puts the original and the clean text side by side under the prefix', () => {
    expect(originalObjectKey('evidence/case-documents/', 'camp', 'doc1')).toBe(
      'evidence/case-documents/camp/doc1/original',
    );
    expect(cleanTextObjectKey('evidence/case-documents/', 'camp', 'doc1')).toBe(
      'evidence/case-documents/camp/doc1/clean.txt',
    );
  });
});

const recordingRepository = (failure?: Error) => {
  const sent: UpdateCommand[] = [];
  const repository = createCaseDocumentsRepository({
    client: {
      send: async (command: UpdateCommand) => {
        sent.push(command);
        if (failure) {
          throw failure;
        }
        return {};
      },
    } as never,
    tableName: 'tabla',
  });
  return { repository, sent };
};

describe('case documents status updates', () => {
  it('claims only pending or already processing documents', async () => {
    const { repository, sent } = recordingRepository();
    expect(await repository.markProcessing('campamento', 'doc', 'ahora')).toBe(true);
    const input = sent[0]?.input;
    expect(input?.Key).toEqual({ settlement_id: 'campamento', document_id: 'doc' });
    expect(input?.ConditionExpression).toBe(
      '(#status IN (:pendingUpload, :processing)) AND attribute_not_exists(retired_at)',
    );
    expect(input?.ExpressionAttributeValues).toMatchObject({
      ':processing': 'processing',
      ':pendingUpload': 'pending_upload',
    });
    expect(Object.keys(input?.ExpressionAttributeNames ?? {})).toEqual(['#status']);
  });

  it('completes only a processing document and clears the error', async () => {
    const { repository, sent } = recordingRepository();
    await repository.complete('campamento', 'doc', {
      extraction: 'ocr',
      pages: 2,
      updatedAt: 'ahora',
    });
    const input = sent[0]?.input;
    expect(input?.ConditionExpression).toBe(
      '(#status = :processing) AND attribute_not_exists(retired_at)',
    );
    expect(input?.UpdateExpression).toContain('REMOVE #error');
    expect(input?.ExpressionAttributeValues).toMatchObject({
      ':ready': 'ready',
      ':extraction': 'ocr',
      ':pages': 2,
    });
  });

  it('saves the review in the same update that marks the document ready', async () => {
    const { repository, sent } = recordingRepository();
    const review = {
      checklist_id: null,
      step_ids: [],
      verdict: 'unidentified' as const,
      items: [],
      reviewed_at: 'ahora',
    };
    await repository.complete('campamento', 'doc', {
      extraction: 'text',
      pages: null,
      review,
      updatedAt: 'ahora',
    });
    const input = sent[0]?.input;
    expect(input?.UpdateExpression).toContain('review = :review');
    expect(input?.ExpressionAttributeValues).toMatchObject({ ':review': review });
  });

  it('does not touch the review when there is none', async () => {
    const { repository, sent } = recordingRepository();
    await repository.complete('campamento', 'doc', {
      extraction: 'text',
      pages: null,
      updatedAt: 'ahora',
    });
    expect(sent[0]?.input?.UpdateExpression).not.toContain('review');
  });

  it('fails only a document that has not finished', async () => {
    const { repository, sent } = recordingRepository();
    const error = { code: 'codigo', message: 'mensaje', trace_id: 'traza' };
    await repository.fail('campamento', 'doc', { error, updatedAt: 'ahora' });
    const input = sent[0]?.input;
    expect(input?.ConditionExpression).toBe(
      '(#status IN (:pendingUpload, :processing)) AND attribute_not_exists(retired_at)',
    );
    expect(input?.ExpressionAttributeValues).toMatchObject({
      ':failed': 'failed',
      ':error': error,
    });
  });

  it('reports false when the condition fails and propagates other errors', async () => {
    const conflict = new ConditionalCheckFailedException({ message: 'estado', $metadata: {} });
    expect(await recordingRepository(conflict).repository.markProcessing('c', 'd', 'a')).toBe(
      false,
    );
    expect(
      await recordingRepository(conflict).repository.complete('c', 'd', {
        extraction: 'text',
        pages: null,
        updatedAt: 'a',
      }),
    ).toBe(false);
    await expect(
      recordingRepository(new Error('acceso denegado')).repository.markProcessing('c', 'd', 'a'),
    ).rejects.toThrow('acceso denegado');
  });
});

describe('original object key parsing', () => {
  it('reads settlement and document from an original key', () => {
    const key = originalObjectKey('evidence/case-documents/', 'campamento', 'doc123');
    expect(parseOriginalObjectKey('evidence/case-documents/', key)).toEqual({
      settlementId: 'campamento',
      documentId: 'doc123',
    });
  });

  it.each([
    'evidence/case-documents/campamento/doc123/clean.txt',
    'evidence/case-documents/campamento/original',
    'evidence/case-documents/campamento/doc123/original/mas',
    'otro/campamento/doc123/original',
    'evidence/case-documents//doc123/original',
  ])('rejects %s', (key) => {
    expect(parseOriginalObjectKey('evidence/case-documents/', key)).toBeNull();
  });
});
