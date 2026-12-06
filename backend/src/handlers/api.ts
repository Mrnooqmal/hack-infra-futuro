import type { ApiError } from '@hif/contracts';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ERRORS } from '../constants/errors';
import { HTTP_STATUS } from '../constants/http';
import { health } from './health';
import { jsonResponse } from './responses';

const routes: Partial<Record<string, () => APIGatewayProxyResultV2>> = {
  'GET /api/health': health,
};

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const route = routes[event.routeKey];
  if (route) {
    return route();
  }
  const error: ApiError = {
    ...ERRORS.serviceUnavailable,
    trace_id: event.requestContext.requestId,
  };
  return jsonResponse(HTTP_STATUS.serviceUnavailable, error);
};
