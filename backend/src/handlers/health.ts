import type { APIGatewayProxyResultV2 } from 'aws-lambda';
import { config } from '../config';
import { HTTP_STATUS } from '../constants/http';
import { jsonResponse } from './responses';

export const health = (): APIGatewayProxyResultV2 =>
  jsonResponse(HTTP_STATUS.ok, { status: 'ok', stage: config.stage });
