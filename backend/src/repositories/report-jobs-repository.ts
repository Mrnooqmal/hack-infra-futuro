import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { ApiError, ReportJob } from '@hif/contracts';
import { JOB_STATUS } from '../constants/reports';

export interface StoredJob extends Omit<ReportJob, 'report'> {
  request_hash: string;
}

export interface ReportJobsRepository {
  create: (job: StoredJob) => Promise<boolean>;
  get: (reportId: string) => Promise<StoredJob | null>;
  claim: (reportId: string, runId: string, now: string, staleBefore: string) => Promise<boolean>;
  refreshPending: (reportId: string, now: string, staleBefore: string) => Promise<boolean>;
  markDone: (reportId: string, now: string) => Promise<boolean>;
  markFailed: (reportId: string, error: ApiError, now: string) => Promise<boolean>;
}

export interface ReportJobsQuery {
  latestForSettlement: (settlementId: string) => Promise<StoredJob | null>;
}

export interface ReportJobsOptions {
  client: Pick<DynamoDBDocumentClient, 'send'>;
  tableName: string;
}

export interface ReportJobsQueryOptions extends ReportJobsOptions {
  settlementIndexName: string;
  pageSize: number;
}

const BASE_NAMES = { '#status': 'status', '#updated': 'updated_at' };

const guarded = async (write: () => Promise<unknown>): Promise<boolean> => {
  try {
    await write();
    return true;
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) {
      return false;
    }
    throw error;
  }
};

const isNewer = (candidate: StoredJob, current: StoredJob | null): boolean =>
  current === null || candidate.created_at > current.created_at;

export const createReportJobsRepository = (options: ReportJobsOptions): ReportJobsRepository => {
  const { client, tableName } = options;
  const update = (
    reportId: string,
    fields: {
      set: string;
      condition: string;
      values: Record<string, unknown>;
      names?: Record<string, string>;
    },
  ) =>
    guarded(() =>
      client.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { id: reportId },
          UpdateExpression: `SET ${fields.set}`,
          ConditionExpression: fields.condition,
          ExpressionAttributeNames: { ...BASE_NAMES, ...fields.names },
          ExpressionAttributeValues: fields.values,
        }),
      ),
    );

  return {
    create: (job) =>
      guarded(() =>
        client.send(
          new PutCommand({
            TableName: tableName,
            Item: { id: job.report_id, ...job },
            ConditionExpression: 'attribute_not_exists(id)',
          }),
        ),
      ),
    get: async (reportId) => {
      const { Item } = await client.send(
        new GetCommand({ TableName: tableName, Key: { id: reportId } }),
      );
      return (Item as StoredJob | undefined) ?? null;
    },
    claim: (reportId, runId, now, staleBefore) =>
      update(reportId, {
        set: '#status = :running, agent_run_id = :run, #updated = :now',
        condition: '#status = :pending OR (#status = :running AND #updated < :staleBefore)',
        values: {
          ':running': JOB_STATUS.running,
          ':pending': JOB_STATUS.pending,
          ':run': runId,
          ':now': now,
          ':staleBefore': staleBefore,
        },
      }),
    refreshPending: (reportId, now, staleBefore) =>
      update(reportId, {
        set: '#updated = :now',
        condition: '#status = :pending AND #updated < :staleBefore',
        values: { ':pending': JOB_STATUS.pending, ':now': now, ':staleBefore': staleBefore },
      }),
    markDone: (reportId, now) =>
      update(reportId, {
        set: '#status = :done, #updated = :now',
        condition: '#status = :running',
        values: { ':done': JOB_STATUS.done, ':running': JOB_STATUS.running, ':now': now },
      }),
    markFailed: (reportId, error, now) =>
      update(reportId, {
        set: '#status = :failed, #error = :error, #updated = :now',
        condition: '#status IN (:pending, :running)',
        names: { '#error': 'error' },
        values: {
          ':failed': JOB_STATUS.failed,
          ':pending': JOB_STATUS.pending,
          ':running': JOB_STATUS.running,
          ':error': error,
          ':now': now,
        },
      }),
  };
};

export const createReportJobsQuery = (options: ReportJobsQueryOptions): ReportJobsQuery => ({
  latestForSettlement: async (settlementId) => {
    let latest: StoredJob | null = null;
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = await options.client.send(
        new QueryCommand({
          TableName: options.tableName,
          IndexName: options.settlementIndexName,
          KeyConditionExpression: 'settlement_id = :settlement',
          ExpressionAttributeValues: { ':settlement': settlementId },
          Limit: options.pageSize,
          ExclusiveStartKey: startKey,
        }),
      );
      (page.Items as StoredJob[] | undefined)?.forEach((item) => {
        latest = isNewer(item, latest) ? item : latest;
      });
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return latest;
  },
});
