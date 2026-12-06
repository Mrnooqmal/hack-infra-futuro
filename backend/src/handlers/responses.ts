import type { APIGatewayProxyResultV2 } from 'aws-lambda';
import { JSON_CONTENT_TYPE } from '../constants/http';

export const jsonResponse = (statusCode: number, body: object): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': JSON_CONTENT_TYPE },
  body: JSON.stringify(body),
});
