import type { APIGatewayProxyEventV2, SQSEvent } from 'aws-lambda';

export const TRACE_ID = 'trace-de-prueba';

export interface ApiEventOptions {
  routeKey: string;
  body?: unknown;
  rawBody?: string;
  headers?: Record<string, string>;
  pathParameters?: Record<string, string>;
}

export const apiEvent = (options: ApiEventOptions): APIGatewayProxyEventV2 =>
  ({
    routeKey: options.routeKey,
    headers: options.headers ?? {},
    pathParameters: options.pathParameters,
    body:
      options.rawBody ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    isBase64Encoded: false,
    requestContext: { requestId: TRACE_ID },
  }) as unknown as APIGatewayProxyEventV2;

export const sqsEvent = (...bodies: string[]): SQSEvent =>
  ({
    Records: bodies.map((body, index) => ({ messageId: `mensaje-${index}`, body })),
  }) as unknown as SQSEvent;

export const sqsEventWithReceives = (body: string, receives: number): SQSEvent =>
  ({
    Records: [
      { messageId: 'mensaje-0', body, attributes: { ApproximateReceiveCount: String(receives) } },
    ],
  }) as unknown as SQSEvent;
