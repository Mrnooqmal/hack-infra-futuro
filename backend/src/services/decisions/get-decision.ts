import type { DecisionRecord } from '@hif/contracts';
import { ERRORS } from '../../constants/errors';
import { AppError } from '../../errors/app-error';
import type { DecisionsRepository } from '../../repositories/decisions-repository';

export const getDecision = async (
  decisionId: string,
  decisions: DecisionsRepository,
): Promise<DecisionRecord> => {
  const stored = await decisions.get(decisionId);
  if (!stored) {
    throw new AppError(ERRORS.decisionNotFound);
  }
  return stored;
};
