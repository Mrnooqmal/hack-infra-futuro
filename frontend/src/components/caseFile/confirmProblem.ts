import { ApiRequestError } from '../../services/api/caseFile';

const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_NOT_ALLOWED = 405;
const RISK_LOCKED_CODE = 'risk_locked';

export type ConfirmProblem = 'role' | 'changed' | 'failed' | 'unavailable' | 'riskLocked';

export const problemOf = (error: unknown): ConfirmProblem => {
  if (!(error instanceof ApiRequestError)) return 'failed';
  if (error.status === HTTP_CONFLICT && error.body?.code === RISK_LOCKED_CODE) return 'riskLocked';
  if (error.status === HTTP_CONFLICT) return 'changed';
  if (error.status === HTTP_NOT_FOUND || error.status === HTTP_NOT_ALLOWED) return 'unavailable';
  return 'failed';
};
