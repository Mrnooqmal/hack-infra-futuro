export const HTTP_STATUS = {
  ok: 200,
  created: 201,
  accepted: 202,
  badRequest: 400,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  internalError: 500,
  serviceUnavailable: 503,
} as const;

export const JSON_CONTENT_TYPE = 'application/json';

export const IDEMPOTENCY_HEADER = 'idempotency-key';

export const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
