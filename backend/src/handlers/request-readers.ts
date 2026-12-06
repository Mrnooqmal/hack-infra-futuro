import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ERRORS } from '../constants/errors';
import { IDEMPOTENCY_HEADER } from '../constants/http';
import { IDEMPOTENCY_KEY_PATTERN } from '../constants/reports';
import { AppError } from '../errors/app-error';

export const readBody = (event: APIGatewayProxyEventV2): unknown => {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body ?? '', 'base64').toString('utf-8')
    : (event.body ?? '');
  try {
    return JSON.parse(raw);
  } catch {
    throw new AppError(ERRORS.invalidRequest);
  }
};

export const readIdempotencyKey = (event: APIGatewayProxyEventV2): string => {
  const key = event.headers?.[IDEMPOTENCY_HEADER];
  if (!key || !IDEMPOTENCY_KEY_PATTERN.test(key)) {
    throw new AppError(ERRORS.idempotencyKeyRequired);
  }
  return key;
};

export const pathParameter = (event: APIGatewayProxyEventV2, name: string): string => {
  const value = event.pathParameters?.[name];
  if (!value) {
    throw new AppError(ERRORS.invalidResourceId);
  }
  return value;
};
