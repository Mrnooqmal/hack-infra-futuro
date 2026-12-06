import { createContext, useContext } from 'react';
import { DEFAULT_PROFILE, PROFILES, type ProfileId, type WeightKey, type Weights } from './ranking';

export type RankingState = {
  profile: ProfileId | 'custom';
  weights: Weights;
  criteriaWithData: Set<WeightKey>;
  selectProfile: (profile: ProfileId) => void;
  setWeight: (key: WeightKey, value: number) => void;
};

export const RankingContext = createContext<RankingState>({
  profile: DEFAULT_PROFILE,
  weights: PROFILES[DEFAULT_PROFILE].weights,
  criteriaWithData: new Set(),
  selectProfile: () => undefined,
  setWeight: () => undefined,
});

export const useRanking = () => useContext(RankingContext);
