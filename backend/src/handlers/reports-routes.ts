import type { ReportRequest } from '@hif/contracts';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ERRORS } from '../constants/errors';
import { HTTP_STATUS, IDEMPOTENCY_HEADER } from '../constants/http';
import { IDEMPOTENCY_KEY_PATTERN, RESOURCE_ID_PATTERN } from '../constants/reports';
import { AppError } from '../errors/app-error';
import { checkContract } from '../schemas/contracts';
import { createReportJob, type CreateReportJobDeps } from '../services/reports/create-report-job';
import {
  getAgentRun,
  getLatestReportJob,
  type GetReportDeps,
} from '../services/reports/get-report';
import type { RouteTable } from './api-router';
import { jsonResponse } from './responses';

export type ReportRoutesDeps = CreateReportJobDeps &
  GetReportDeps & { allowedSettlementIds: ReadonlySet<string> };

const readBody = (event: APIGatewayProxyEventV2): unknown => {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body ?? '', 'base64').toString('utf-8')
    : (event.body ?? '');
  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError(ERRORS.invalidRequest);
  }
};

const readReportRequest = (
  event: APIGatewayProxyEventV2,
  allowedSettlementIds: ReadonlySet<string>,
): ReportRequest => {
  const body = readBody(event);
  if (!checkContract('report-request', body).valid) {
    throw new AppError(ERRORS.invalidRequest);
  }
  const request = body as ReportRequest;
  [request.settlement_id, request.land_id].forEach((id) => {
    if (id !== null && id !== undefined && !RESOURCE_ID_PATTERN.test(id)) {
      throw new AppError(ERRORS.invalidResourceId);
    }
  });
  if (!allowedSettlementIds.has(request.settlement_id)) {
    throw new AppError(ERRORS.reportNotAllowed);
  }
  return request;
};

const readIdempotencyKey = (event: APIGatewayProxyEventV2): string => {
  const key = event.headers?.[IDEMPOTENCY_HEADER];
  if (!key || !IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new AppError(ERRORS.idempotencyKeyRequired);
  }
  return key;
};

const pathParameter = (event: APIGatewayProxyEventV2, name: string): string => {
  const value = event.pathParameters?.[name];
  if (!value) {
    throw new AppError(ERRORS.invalidResourceId);
  }
  return value;
};

export const buildReportRoutes = (deps: ReportRoutesDeps): RouteTable => ({
  'POST /api/reports': async (event, context) => {
    const job = await createReportJob(
      {
        request: readReportRequest(event, deps.allowedSettlementIds),
        idempotencyKey: readIdempotencyKey(event),
        traceId: context.traceId,
      },
      { ...deps, logger: context.logger },
    );
    return jsonResponse(HTTP_STATUS.accepted, job);
  },
  'GET /api/reports/{settlementId}': async (event, context) =>
    jsonResponse(
      HTTP_STATUS.ok,
      await getLatestReportJob(pathParameter(event, 'settlementId'), context.traceId, deps),
    ),
  'GET /api/agent-runs/{id}': async (event) =>
    jsonResponse(HTTP_STATUS.ok, await getAgentRun(pathParameter(event, 'id'), deps)),
});
