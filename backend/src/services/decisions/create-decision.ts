import { createHash } from 'node:crypto';
import type { DecisionCreated, DecisionRecord, DecisionRequest } from '@hif/contracts';
import { DECISION_ID_HASH_LENGTH, DECISION_ID_PREFIX } from '../../constants/decisions';
import { ERRORS } from '../../constants/errors';
import { AppError } from '../../errors/app-error';
import type { Logger } from '../../logging/logger';
import type { DecisionArtifactsRepository } from '../../repositories/decision-artifacts-repository';
import type { DecisionsRepository } from '../../repositories/decisions-repository';
import { canonicalJson, type Json } from './canonical-json';

export interface CreateDecisionDeps {
  decisions: DecisionsRepository;
  artifacts: DecisionArtifactsRepository;
  logger: Logger;
}

export interface CreateDecisionInput {
  request: DecisionRequest;
  idempotencyKey: string;
}

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export const contentHashOf = (request: DecisionRequest): string =>
  sha256(canonicalJson(request as unknown as Json));

const decisionIdFor = (idempotencyKey: string): string =>
  `${DECISION_ID_PREFIX}-${sha256(idempotencyKey).slice(0, DECISION_ID_HASH_LENGTH)}`;

const toRecord = (input: CreateDecisionInput): DecisionRecord => ({
  ...input.request,
  id: decisionIdFor(input.idempotencyKey),
  content_hash: contentHashOf(input.request),
});

const toCreated = (stored: DecisionRecord): DecisionCreated => ({
  id: stored.id,
  content_hash: stored.content_hash,
});

const replay = async (
  candidate: DecisionRecord,
  deps: CreateDecisionDeps,
): Promise<DecisionCreated> => {
  const stored = await deps.decisions.get(candidate.id);
  if (!stored) {
    throw new Error(`Decision ${candidate.id} exists but cannot be read`);
  }
  if (stored.content_hash !== candidate.content_hash) {
    throw new AppError(ERRORS.idempotencyConflict);
  }
  deps.logger.info('decision_replayed', { decision_id: stored.id });
  return toCreated(stored);
};

export const createDecision = async (
  input: CreateDecisionInput,
  deps: CreateDecisionDeps,
): Promise<DecisionCreated> => {
  const candidate = toRecord(input);
  if (await deps.decisions.get(candidate.id)) {
    return replay(candidate, deps);
  }
  await deps.artifacts.putDecision(candidate);
  const created = await deps.decisions.create(candidate);
  if (!created) {
    return replay(candidate, deps);
  }
  deps.logger.info('decision_created', { decision_id: candidate.id });
  return toCreated(candidate);
};
