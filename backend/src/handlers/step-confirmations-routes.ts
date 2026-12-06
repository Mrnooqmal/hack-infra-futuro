import type { StepConfirmationRequest } from '@hif/contracts';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ERRORS } from '../constants/errors';
import { HTTP_STATUS } from '../constants/http';
import { RESOURCE_ID_PATTERN } from '../constants/reports';
import { AppError } from '../errors/app-error';
import { checkContract } from '../schemas/contracts';
import { confirmStep, type ConfirmStepDeps } from '../services/step-confirmations/confirm-step';
import type { RouteTable } from './api-router';
import { pathParameter, readBody, readIdempotencyKey } from './request-readers';
import { jsonResponse } from './responses';

const readConfirmationRequest = (event: APIGatewayProxyEventV2): StepConfirmationRequest => {
  const body = readBody(event);
  if (!checkContract('step-confirmation-request', body).valid) {
    throw new AppError(ERRORS.invalidRequest);
  }
  return body as StepConfirmationRequest;
};

const readResourceId = (event: APIGatewayProxyEventV2, name: string): string => {
  const value = pathParameter(event, name);
  if (!RESOURCE_ID_PATTERN.test(value)) {
    throw new AppError(ERRORS.invalidResourceId);
  }
  return value;
};

export const buildStepConfirmationRoutes = (deps: Omit<ConfirmStepDeps, 'logger'>): RouteTable => ({
  'POST /api/reports/{settlementId}/steps/{stepId}/confirmations': async (event, context) =>
    jsonResponse(
      HTTP_STATUS.created,
      await confirmStep(
        {
          settlementId: readResourceId(event, 'settlementId'),
          stepId: readResourceId(event, 'stepId'),
          request: readConfirmationRequest(event),
          idempotencyKey: readIdempotencyKey(event),
        },
        { ...deps, logger: context.logger },
      ),
    ),
});
