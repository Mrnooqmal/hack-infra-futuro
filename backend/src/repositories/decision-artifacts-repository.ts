import type { DecisionRecord } from '@hif/contracts';
import { OBJECT_EXTENSION } from '../constants/reports';
import type { ObjectStore } from './object-store';

export interface DecisionArtifactsRepository {
  putDecision: (decision: DecisionRecord) => Promise<void>;
}

export interface DecisionArtifactsOptions {
  store: ObjectStore;
  decisionsPrefix: string;
}

export const createDecisionArtifactsRepository = ({
  store,
  decisionsPrefix,
}: DecisionArtifactsOptions): DecisionArtifactsRepository => ({
  putDecision: (decision) =>
    store.putJson(`${decisionsPrefix}${decision.id}${OBJECT_EXTENSION}`, decision),
});
