import type { CommuneSummary, Evaluation } from '@hif/contracts';
import {
  getCommuneSummaries,
  getEvaluations,
  getLands,
  getSettlements,
  type LandCollection,
  type SettlementCollection,
} from '../services/api/staticData';
import { useAsync } from './useAsync';

export type MapData = {
  settlements: SettlementCollection;
  lands: LandCollection;
  evaluations: Evaluation[] | null;
  communeSummaries: CommuneSummary[] | null;
};

const loadMapData = async (): Promise<MapData> => {
  const [settlements, lands, evaluations, communeSummaries] = await Promise.all([
    getSettlements(),
    getLands(),
    getEvaluations(),
    getCommuneSummaries(),
  ]);
  return { settlements, lands, evaluations, communeSummaries };
};

export const useMapData = () => useAsync(loadMapData);
