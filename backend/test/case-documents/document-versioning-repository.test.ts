import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import type { QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it } from 'vitest';
import { createCaseDocumentsRepository } from '../../src/repositories/case-documents-repository';
import { storedDocument } from './fixtures/api';

const legacyItem = () => {
  const legacy: Record<string, unknown> = { ...storedDocument({ document_id: 'a' }) };
  delete legacy.series_id;
  delete legacy.version;
  return legacy;
};

const repositoryReturning = (items: unknown[]) =>
  createCaseDocumentsRepository({
    client: { send: async () => ({ Items: items }) } as never,
    tableName: 'tabla',
  });

const recording = (failure?: Error) => {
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

describe('case documents repository versions', () => {
  it('normalizes documents stored before versions existed', async () => {
    const [document] = await repositoryReturning([legacyItem()]).listBySettlement('campamento');
    expect(document).toMatchObject({ document_id: 'a', series_id: 'a', version: 1 });
  });

  it('keeps the series and version of a stored document', async () => {
    const item = storedDocument({ document_id: 'b', series_id: 'a', version: 2 });
    const [document] = await repositoryReturning([item]).listAllBySettlement('campamento');
    expect(document).toMatchObject({ series_id: 'a', version: 2 });
  });

  it('lists only current documents by default and everything on request', async () => {
    const items = [
      storedDocument({ document_id: 'vigente' }),
      storedDocument({ document_id: 'retirado', retired_at: '2026-12-06T12:00:00.000Z' }),
    ];
    const repository = repositoryReturning(items);
    expect((await repository.listBySettlement('c')).map((d) => d.document_id)).toEqual(['vigente']);
    expect((await repository.listAllBySettlement('c')).map((d) => d.document_id)).toEqual([
      'vigente',
      'retirado',
    ]);
  });

  it('normalizes a single read', async () => {
    const repository = createCaseDocumentsRepository({
      client: { send: async () => ({ Item: legacyItem() }) } as never,
      tableName: 'tabla',
    });
    expect(await repository.get('c', 'a')).toMatchObject({ series_id: 'a', version: 1 });
  });

  it('retires only an existing document that is not retired yet', async () => {
    const { repository, sent } = recording();
    const result = await repository.retire('campamento', 'doc', {
      reason: 'replaced',
      replacedBy: 'nuevo',
      at: 'ahora',
    });
    expect(result).toBe(true);
    const input = sent[0]?.input;
    expect(input?.Key).toEqual({ settlement_id: 'campamento', document_id: 'doc' });
    expect(input?.ConditionExpression).toBe(
      'attribute_exists(document_id) AND attribute_not_exists(retired_at)',
    );
    expect(input?.ExpressionAttributeValues).toEqual({
      ':retiredAt': 'ahora',
      ':reason': 'replaced',
      ':replacedBy': 'nuevo',
    });
  });

  it('answers false when the document is gone or already retired and propagates other errors', async () => {
    const conflict = new ConditionalCheckFailedException({ message: 'estado', $metadata: {} });
    const retirement = { reason: 'removed' as const, replacedBy: null, at: 'ahora' };
    expect(await recording(conflict).repository.retire('c', 'd', retirement)).toBe(false);
    await expect(
      recording(new Error('acceso denegado')).repository.retire('c', 'd', retirement),
    ).rejects.toThrow('acceso denegado');
  });

  it('never queries with a filter so the repository sees retired documents too', async () => {
    const queries: QueryCommand[] = [];
    const repository = createCaseDocumentsRepository({
      client: {
        send: async (command: QueryCommand) => {
          queries.push(command);
          return { Items: [] };
        },
      } as never,
      tableName: 'tabla',
    });
    await repository.listBySettlement('c');
    expect(queries[0]?.input.FilterExpression).toBeUndefined();
  });
});
