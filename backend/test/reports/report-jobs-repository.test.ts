import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { QueryCommand, UpdateCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it } from 'vitest';
import {
  createReportJobsQuery,
  createReportJobsRepository,
} from '../../src/repositories/report-jobs-repository';
import { pendingJob } from './fixtures/worker';

const conditionalFailure = () =>
  new ConditionalCheckFailedException({ message: 'condición', $metadata: {} });

const recordingClient = (reply: (command: unknown) => unknown) => {
  const commands: Array<{ input: Record<string, unknown> }> = [];
  return {
    commands,
    client: {
      send: async (command: { input: Record<string, unknown> }) => {
        commands.push(command);
        return reply(command);
      },
    } as never,
  };
};

describe('report jobs repository', () => {
  it('creates a job only if the id is free and tells when it already exists', async () => {
    const taken = recordingClient(() => {
      throw conditionalFailure();
    });
    const repository = createReportJobsRepository({ client: taken.client, tableName: 'tabla' });
    expect(await repository.create(pendingJob())).toBe(false);
    const command = taken.commands[0] as unknown as PutCommand;
    expect(command).toBeInstanceOf(PutCommand);
    expect(command.input).toMatchObject({
      TableName: 'tabla',
      ConditionExpression: 'attribute_not_exists(id)',
      Item: { id: pendingJob().report_id },
    });
  });

  it('propagates errors that are not condition failures', async () => {
    const broken = recordingClient(() => {
      throw new Error('red');
    });
    const repository = createReportJobsRepository({ client: broken.client, tableName: 'tabla' });
    await expect(repository.create(pendingJob())).rejects.toThrow('red');
  });

  it('claims a job only from pending or from a stale running state', async () => {
    const ok = recordingClient(() => ({}));
    const repository = createReportJobsRepository({ client: ok.client, tableName: 'tabla' });
    expect(await repository.claim('r', 'run-r', 'ahora', 'antes')).toBe(true);
    const command = ok.commands[0] as unknown as UpdateCommand;
    expect(command.input.ConditionExpression).toBe(
      '#status = :pending OR (#status = :running AND #updated < :staleBefore)',
    );
    expect(command.input.ExpressionAttributeValues).toMatchObject({
      ':run': 'run-r',
      ':staleBefore': 'antes',
    });
  });

  it('reports false when a transition condition fails', async () => {
    const lost = recordingClient(() => {
      throw conditionalFailure();
    });
    const repository = createReportJobsRepository({ client: lost.client, tableName: 'tabla' });
    expect(await repository.markDone('r', 'ahora')).toBe(false);
    expect(
      await repository.markFailed('r', { code: 'c', message: 'm', trace_id: 't' }, 'ahora'),
    ).toBe(false);
  });

  it('declares every expression attribute name it uses and no other', async () => {
    const ok = recordingClient(() => ({}));
    const repository = createReportJobsRepository({ client: ok.client, tableName: 'tabla' });
    await repository.claim('r', 'run', 'a', 'b');
    await repository.refreshPending('r', 'a', 'b');
    await repository.markDone('r', 'a');
    await repository.markFailed('r', { code: 'c', message: 'm', trace_id: 't' }, 'a');
    ok.commands.forEach(({ input }) => {
      const expression = `${input.UpdateExpression} ${input.ConditionExpression}`;
      const names = Object.keys(input.ExpressionAttributeNames as object);
      const used = expression.match(/#\w+/g) ?? [];
      expect(new Set(used)).toEqual(new Set(names));
    });
  });

  it('queries the settlement index through every page and returns the newest job', async () => {
    const older = pendingJob({ report_id: 'a', created_at: '2026-12-06T10:00:00.000Z' });
    const newer = pendingJob({ report_id: 'b', created_at: '2026-12-06T11:00:00.000Z' });
    const pages = [{ Items: [newer], LastEvaluatedKey: { id: 'b' } }, { Items: [older] }];
    const paged = recordingClient(() => pages.shift());
    const query = createReportJobsQuery({
      client: paged.client,
      tableName: 'tabla',
      settlementIndexName: 'indice',
      pageSize: 25,
    });
    expect((await query.latestForSettlement('s'))?.report_id).toBe('b');
    expect(paged.commands).toHaveLength(2);
    const first = paged.commands[0] as unknown as QueryCommand;
    expect(first.input).toMatchObject({ IndexName: 'indice', Limit: 25 });
    expect((paged.commands[1] as unknown as QueryCommand).input.ExclusiveStartKey).toEqual({
      id: 'b',
    });
  });

  it('answers null when the settlement has no jobs', async () => {
    const empty = recordingClient(() => ({ Items: [] }));
    const query = createReportJobsQuery({
      client: empty.client,
      tableName: 'tabla',
      settlementIndexName: 'indice',
      pageSize: 25,
    });
    expect(await query.latestForSettlement('s')).toBeNull();
  });
});

describe('report jobs repository transitions', () => {
  it('refreshes only a pending job older than the limit', async () => {
    const ok = recordingClient(() => ({}));
    const repository = createReportJobsRepository({ client: ok.client, tableName: 'tabla' });
    expect(await repository.refreshPending('r', 'ahora', 'antes')).toBe(true);
    const command = ok.commands[0] as unknown as UpdateCommand;
    expect(command.input.ConditionExpression).toBe(
      '#status = :pending AND #updated < :staleBefore',
    );
  });
});

describe('report jobs repository transitions', () => {
  it('refreshes only a pending job older than the limit', async () => {
    const ok = recordingClient(() => ({}));
    const repository = createReportJobsRepository({ client: ok.client, tableName: 'tabla' });
    expect(await repository.refreshPending('r', 'ahora', 'antes')).toBe(true);
    const command = ok.commands[0] as unknown as UpdateCommand;
    expect(command.input.ConditionExpression).toBe(
      '#status = :pending AND #updated < :staleBefore',
    );
  });
});
