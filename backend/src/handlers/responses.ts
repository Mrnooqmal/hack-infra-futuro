import type { APIGatewayProxyResultV2 } from 'aws-lambda';

export const jsonResponse = (statusCode: number, body: object): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
