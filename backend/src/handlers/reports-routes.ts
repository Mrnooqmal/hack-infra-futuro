import type { ReportRequest } from '@hif/contracts';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ERRORS } from '../constants/errors';
import { HTTP_STATUS } from '../constants/http';
import { RESOURCE_ID_PATTERN } from '../constants/reports';
import { AppError } from '../errors/app-error';
import { checkContract } from '../schemas/contracts';
import { createReportJob, type CreateReportJobDeps } from '../services/reports/create-report-job';
import {
  getAgentRun,
  getLatestReportJob,
  type GetReportDeps,
} from '../services/reports/get-report';
import type { RouteTable } from './api-router';
import { pathParameter, readBody, readIdempotencyKey } from './request-readers';
import { jsonResponse } from './responses';

export type ReportRoutesDeps = CreateReportJobDeps &
  GetReportDeps & { allowedSettlementIds: ReadonlySet<string> };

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
