const HTTP_OK = 200;
const HTTP_SERVICE_UNAVAILABLE = 503;
const HEALTH_ROUTE = 'GET /api/health';
const ERROR_CODE = 'service_unavailable';
const ERROR_MESSAGE = 'El servicio todavía no está disponible.';

const respond = (statusCode, body) => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const handler = async (event) => {
  if (event.routeKey === HEALTH_ROUTE) {
    return respond(HTTP_OK, { status: 'ok', stage: process.env.APP_STAGE });
  }
  return respond(HTTP_SERVICE_UNAVAILABLE, {
    code: ERROR_CODE,
    message: ERROR_MESSAGE,
    trace_id: event.requestContext.requestId,
  });
};
