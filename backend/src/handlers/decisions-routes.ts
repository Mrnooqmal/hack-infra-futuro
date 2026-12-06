import type { DecisionRequest } from '@hif/contracts';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ERRORS } from '../constants/errors';
import { HTTP_STATUS } from '../constants/http';
import { RESOURCE_ID_PATTERN } from '../constants/reports';
import { AppError } from '../errors/app-error';
import { checkContract } from '../schemas/contracts';
import { createDecision, type CreateDecisionDeps } from '../services/decisions/create-decision';
import { getDecision } from '../services/decisions/get-decision';
import type { RouteTable } from './api-router';
import { pathParameter, readBody, readIdempotencyKey } from './request-readers';
import { jsonResponse } from './responses';

const readDecisionRequest = (event: APIGatewayProxyEventV2): DecisionRequest => {
  const body = readBody(event);
  if (!checkContract('decision-request', body).valid) {
    throw new AppError(ERRORS.invalidRequest);
  }
  const request = body as DecisionRequest;
  [request.settlement_id, request.decision.land_id].forEach((id) => {
    if (id !== null && id !== undefined && !RESOURCE_ID_PATTERN.test(id)) {
      throw new AppError(ERRORS.invalidResourceId);
    }
  });
  return request;
};

export const buildDecisionRoutes = (deps: Omit<CreateDecisionDeps, 'logger'>): RouteTable => ({
  'POST /api/decisions': async (event, context) =>
    jsonResponse(
      HTTP_STATUS.created,
      await createDecision(
        { request: readDecisionRequest(event), idempotencyKey: readIdempotencyKey(event) },
        { ...deps, logger: context.logger },
      ),
    ),
  'GET /api/decisions/{id}': async (event) =>
    jsonResponse(HTTP_STATUS.ok, await getDecision(pathParameter(event, 'id'), deps.decisions)),
});
