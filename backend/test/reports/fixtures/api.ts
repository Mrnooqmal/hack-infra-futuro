import type { APIGatewayProxyResultV2 } from 'aws-lambda';
import { createApiHandler } from '../../../src/handlers/api-router';
import { buildReportRoutes } from '../../../src/handlers/reports-routes';
import { createLogger } from '../../../src/logging/logger';
import { SETTLEMENT_ID } from './case-data';
import { memoryArtifacts, memoryJobs, memoryQueue, type MemoryQueue } from './memory';

export const FIXED_NOW = new Date('2026-12-06T12:00:00.000Z');

export const buildApi = (
  queue: MemoryQueue = memoryQueue(),
  clock: { now: Date } = { now: FIXED_NOW },
) => {
  const jobs = memoryJobs();
  const artifacts = memoryArtifacts();
  const logLines: string[] = [];
  const logger = createLogger({}, (line) => logLines.push(line));
  const handler = createApiHandler(
    buildReportRoutes({
      jobs,
      query: jobs,
      artifacts,
      queue,
      allowedSettlementIds: new Set([SETTLEMENT_ID]),
      now: () => clock.now,
      logger,
      pendingRequeueSeconds: 120,
      runStaleSeconds: 900,
      staleMarginSeconds: 60,
    }),
    logger,
  );
  return { handler, jobs, artifacts, queue, logLines, clock };
};

export const parsed = (result: APIGatewayProxyResultV2) => {
  const response = result as { statusCode: number; body: string };
  return {
    status: response.statusCode,
    body: JSON.parse(response.body) as Record<string, unknown>,
  };
};
