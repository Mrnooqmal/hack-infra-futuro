import type { APIGatewayProxyResultV2 } from 'aws-lambda';
import { config } from '../config';

const HTTP_OK = 200;

export const handler = async (): Promise<APIGatewayProxyResultV2> => ({
  statusCode: HTTP_OK,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ status: 'ok', stage: config.stage }),
});
