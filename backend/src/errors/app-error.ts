import type { ApiError } from '@hif/contracts';
import type { ErrorDefinition } from '../constants/errors';

export class AppError extends Error {
  readonly definition: ErrorDefinition;

  constructor(definition: ErrorDefinition) {
    super(definition.code);
    this.definition = definition;
  }
}

export const toApiError = (definition: ErrorDefinition, traceId: string): ApiError => ({
  code: definition.code,
  message: definition.message,
  trace_id: traceId,
});
