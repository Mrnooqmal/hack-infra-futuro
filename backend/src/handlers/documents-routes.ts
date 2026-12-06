import type { DocumentUploadRequest } from '@hif/contracts';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { documentTooLarge, ERRORS } from '../constants/errors';
import { HTTP_STATUS } from '../constants/http';
import { RESOURCE_ID_PATTERN } from '../constants/reports';
import { BYTES_PER_MEGABYTE } from '../constants/document-uploads';
import { AppError } from '../errors/app-error';
import { checkContract } from '../schemas/contracts';
import {
  createDocumentUpload,
  type CreateUploadDeps,
} from '../services/document-uploads/create-upload';
import {
  listCaseDocuments,
  type ListDocumentsDeps,
} from '../services/document-uploads/list-documents';
import type { RouteTable } from './api-router';
import { pathParameter, readBody } from './request-readers';
import { jsonResponse } from './responses';

export type DocumentRoutesDeps = CreateUploadDeps &
  ListDocumentsDeps & {
    allowedSettlementIds: ReadonlySet<string>;
    maxBytes: number;
  };

const SETTLEMENT_PARAMETER = 'settlementId';

const MEGABYTE_DECIMALS = 1;

const readSettlementId = (event: APIGatewayProxyEventV2): string => {
  const settlementId = pathParameter(event, SETTLEMENT_PARAMETER);
  if (!RESOURCE_ID_PATTERN.test(settlementId)) {
    throw new AppError(ERRORS.invalidResourceId);
  }
  return settlementId;
};

const readUploadRequest = (
  event: APIGatewayProxyEventV2,
  maxBytes: number,
): DocumentUploadRequest => {
  const body = readBody(event);
  if (!checkContract('document-upload-request', body).valid) {
    throw new AppError(ERRORS.invalidRequest);
  }
  const request = body as DocumentUploadRequest;
  if (request.size_bytes > maxBytes) {
    throw new AppError(
      documentTooLarge(Number((maxBytes / BYTES_PER_MEGABYTE).toFixed(MEGABYTE_DECIMALS))),
    );
  }
  return request;
};

const assertAllowed = (settlementId: string, allowed: ReadonlySet<string>): void => {
  if (!allowed.has(settlementId)) {
    throw new AppError(ERRORS.documentNotAllowed);
  }
};

export const buildDocumentRoutes = (deps: DocumentRoutesDeps): RouteTable => ({
  'POST /api/case-files/{settlementId}/documents': async (event, context) => {
    const settlementId = readSettlementId(event);
    const request = readUploadRequest(event, deps.maxBytes);
    assertAllowed(settlementId, deps.allowedSettlementIds);
    const ticket = await createDocumentUpload(
      { settlementId, request },
      { ...deps, logger: context.logger },
    );
    return jsonResponse(HTTP_STATUS.created, ticket);
  },
  'GET /api/case-files/{settlementId}/documents': async (event, context) => {
    const settlementId = readSettlementId(event);
    if (!deps.allowedSettlementIds.has(settlementId)) {
      throw new AppError(ERRORS.caseNotFound);
    }
    return jsonResponse(
      HTTP_STATUS.ok,
      await listCaseDocuments(settlementId, context.traceId, deps),
    );
  },
});
