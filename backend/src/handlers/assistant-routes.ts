import type { VoiceQueryRequest } from '@hif/contracts';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { ERRORS } from '../constants/errors';
import { HTTP_STATUS } from '../constants/http';
import { RESOURCE_ID_PATTERN } from '../constants/reports';
import { AppError } from '../errors/app-error';
import { checkContract } from '../schemas/contracts';
import {
  answerCaseQuestion,
  type AnswerQuestionDeps,
} from '../services/case-assistant/answer-case-question';
import type { RouteTable } from './api-router';
import { readBody } from './request-readers';
import { jsonResponse } from './responses';

export type AssistantRoutesDeps = Omit<AnswerQuestionDeps, 'logger'> & {
  allowedSettlementIds: ReadonlySet<string>;
};

const readQuestion = (
  event: APIGatewayProxyEventV2,
  allowedSettlementIds: ReadonlySet<string>,
): VoiceQueryRequest => {
  const body = readBody(event);
  if (!checkContract('voice-query-request', body).valid) {
    throw new AppError(ERRORS.invalidRequest);
  }
  const request = body as VoiceQueryRequest;
  if (!RESOURCE_ID_PATTERN.test(request.settlement_id)) {
    throw new AppError(ERRORS.invalidResourceId);
  }
  if (!allowedSettlementIds.has(request.settlement_id)) {
    throw new AppError(ERRORS.reportNotAllowed);
  }
  const question = request.question.trim();
  if (question.length === 0) {
    throw new AppError(ERRORS.invalidRequest);
  }
  return { settlement_id: request.settlement_id, question };
};

export const buildAssistantRoutes = (deps: AssistantRoutesDeps): RouteTable => ({
  'POST /api/voice/query': async (event, context) => {
    const request = readQuestion(event, deps.allowedSettlementIds);
    const answer = await answerCaseQuestion(request.settlement_id, request.question, {
      ...deps,
      logger: context.logger,
    });
    return jsonResponse(HTTP_STATUS.ok, answer);
  },
});
