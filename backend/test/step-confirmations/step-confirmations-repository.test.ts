import { NoSuchKey, S3ServiceException } from '@aws-sdk/client-s3';
import type { StepConfirmation } from '@hif/contracts';
import { describe, expect, it, vi } from 'vitest';
import { createStepConfirmationsRepository } from '../../src/repositories/step-confirmations-repository';

const BUCKET = 'bucket';
const PREFIX = 'reports/step-confirmations/';

const record = (id: string): StepConfirmation =>
  ({ id, settlement_id: 'camp-1', step_id: 'paso', decision: 'confirm' }) as StepConfirmation;

const preconditionFailed = () =>
  new S3ServiceException({
    name: 'PreconditionFailed',
    $fault: 'client',
    $metadata: { httpStatusCode: 412 },
  });

const fakeClient = () => {
  const objects = new Map<string, string>();
  const sent: { name: string; input: Record<string, unknown> }[] = [];
  const send = vi.fn(async (command: { constructor: { name: string }; input: never }) => {
    const input = command.input as Record<string, unknown>;
    sent.push({ name: command.constructor.name, input });
    if (command.constructor.name === 'PutObjectCommand') {
      if (input.IfNoneMatch === '*' && objects.has(input.Key as string)) {
        throw preconditionFailed();
      }
      objects.set(input.Key as string, input.Body as string);
      return {};
    }
    if (command.constructor.name === 'GetObjectCommand') {
      const body = objects.get(input.Key as string);
      if (body === undefined) {
        throw new NoSuchKey({ message: 'missing', $metadata: {} });
      }
      return { Body: { transformToString: async () => body } };
    }
    const keys = [...objects.keys()].filter((key) => key.startsWith(input.Prefix as string));
    const start = input.ContinuationToken ? Number(input.ContinuationToken) : 0;
    const page = keys.slice(start, start + 1);
    return {
      Contents: page.map((Key) => ({ Key })),
      NextContinuationToken: start + 1 < keys.length ? String(start + 1) : undefined,
    };
  });
  return { client: { send } as never, objects, sent };
};

describe('step confirmations repository', () => {
  it('writes each record once under the settlement and refuses to overwrite', async () => {
    const { client, objects, sent } = fakeClient();
    const repository = createStepConfirmationsRepository({
      client,
      bucket: BUCKET,
      prefix: PREFIX,
    });
    expect(await repository.putIfAbsent(record('a'))).toBe(true);
    expect(await repository.putIfAbsent(record('a'))).toBe(false);
    expect([...objects.keys()]).toEqual([`${PREFIX}camp-1/a.json`]);
    expect(sent[0]?.input).toMatchObject({ Bucket: BUCKET, IfNoneMatch: '*' });
  });

  it('reads a record and answers null when it does not exist', async () => {
    const { client } = fakeClient();
    const repository = createStepConfirmationsRepository({
      client,
      bucket: BUCKET,
      prefix: PREFIX,
    });
    await repository.putIfAbsent(record('a'));
    expect(await repository.get('camp-1', 'a')).toEqual(record('a'));
    expect(await repository.get('camp-1', 'b')).toBeNull();
  });

  it('lists every record of one settlement across pages and no others', async () => {
    const { client } = fakeClient();
    const repository = createStepConfirmationsRepository({
      client,
      bucket: BUCKET,
      prefix: PREFIX,
    });
    await repository.putIfAbsent(record('a'));
    await repository.putIfAbsent(record('b'));
    await repository.putIfAbsent({ ...record('c'), settlement_id: 'camp-2' });
    const listed = await repository.listBySettlement('camp-1');
    expect(listed.map((item) => item.id).sort()).toEqual(['a', 'b']);
  });

  it('propagates unexpected storage errors', async () => {
    const send = vi.fn(async () => {
      throw new Error('boom');
    });
    const repository = createStepConfirmationsRepository({
      client: { send } as never,
      bucket: BUCKET,
      prefix: PREFIX,
    });
    await expect(repository.putIfAbsent(record('a'))).rejects.toThrow('boom');
  });
});
