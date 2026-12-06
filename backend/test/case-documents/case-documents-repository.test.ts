import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it } from 'vitest';
import { createCaseDocumentsRepository } from '../../src/repositories/case-documents-repository';
import { cleanTextObjectKey, originalObjectKey } from '../../src/repositories/case-document-keys';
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
