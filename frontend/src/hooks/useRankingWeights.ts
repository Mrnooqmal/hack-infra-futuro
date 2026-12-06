import { useCallback, useMemo, useState } from 'react';
import {
  CUSTOM_PROFILE,
  DEFAULT_PROFILE,
  PROFILES,
  type ProfileId,
  type WeightKey,
  type Weights,
} from '../components/map/ranking';

type WeightsState = { profile: ProfileId | typeof CUSTOM_PROFILE; weights: Weights };

export const useRankingWeights = () => {
  const [state, setState] = useState<WeightsState>({
    profile: DEFAULT_PROFILE,
    weights: PROFILES[DEFAULT_PROFILE].weights,
  });

  const selectProfile = useCallback(
    (profile: ProfileId) => setState({ profile, weights: PROFILES[profile].weights }),
    [],
  );

  const setWeight = useCallback(
    (key: WeightKey, value: number) =>
      setState((current) => ({
        profile: CUSTOM_PROFILE,
        weights: { ...current.weights, [key]: value },
      })),
    [],
  );

  return useMemo(() => ({ ...state, selectProfile, setWeight }), [state, selectProfile, setWeight]);
};
