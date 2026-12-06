import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ERRORS, type ErrorDefinition } from '../constants/errors';
import { AppError, toApiError } from '../errors/app-error';
import type { Logger } from '../logging/logger';
import { jsonResponse } from './responses';

export interface RouteContext {
  traceId: string;
  logger: Logger;
}

export type Route = (
  event: APIGatewayProxyEventV2,
  context: RouteContext,
) => Promise<APIGatewayProxyResultV2>;

export type RouteTable = Partial<Record<string, Route>>;

const errorResponse = (definition: ErrorDefinition, traceId: string): APIGatewayProxyResultV2 =>
  jsonResponse(definition.status, toApiError(definition, traceId));

const handleFailure = (
  error: unknown,
  context: RouteContext,
  routeKey: string,
): APIGatewayProxyResultV2 => {
  if (error instanceof AppError) {
    context.logger.info('request_rejected', { code: error.definition.code, route: routeKey });
    return errorResponse(error.definition, context.traceId);
  }
  context.logger.error('request_failed', {
    route: routeKey,
    error: error instanceof Error ? error.name : 'unknown',
  });
  return errorResponse(ERRORS.internal, context.traceId);
};

export const createApiHandler =
  (routes: RouteTable, logger: Logger) =>
  async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
    const traceId = event.requestContext.requestId;
    const context: RouteContext = { traceId, logger: logger.child({ trace_id: traceId }) };
    const route = routes[event.routeKey];
    if (!route) {
      return errorResponse(ERRORS.serviceUnavailable, traceId);
    }
    try {
      return await route(event, context);
    } catch (error) {
      return handleFailure(error, context, event.routeKey);
    }
  };
