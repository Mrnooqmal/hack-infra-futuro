import type {
  AgentRun,
  CommuneSummary,
  Evaluation,
  Land,
  Report,
  Settlement,
} from '@hif/contracts';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { config } from '../../config';
import { DATA_FILES } from '../../constants/map';
import { REQUEST_TIMEOUT_MS } from '../../constants/network';

export type SettlementCollection = FeatureCollection<Polygon | MultiPolygon, Settlement>;
export type LandCollection = FeatureCollection<Polygon | MultiPolygon, Land>;

export class DataRequestError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
  ) {
    super(`Request for ${path} failed with status ${status}`);
  }
}

const MISSING_FILE_STATUSES = [403, 404];

const fetchJson = async <T>(path: string): Promise<T> => {
  const response = await fetch(`${config.dataBaseUrl}/${path}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new DataRequestError(path, response.status);
  return (await response.json()) as T;
};

const fetchOptionalJson = async <T>(path: string): Promise<T | null> => {
  try {
    return await fetchJson<T>(path);
  } catch (error) {
    if (error instanceof DataRequestError && MISSING_FILE_STATUSES.includes(error.status)) {
      return null;
    }
    throw error;
  }
};

export const getSettlements = () => fetchJson<SettlementCollection>(DATA_FILES.settlements);

export const getLands = () => fetchJson<LandCollection>(DATA_FILES.lands);

export const getEvaluations = () => fetchOptionalJson<Evaluation[]>(DATA_FILES.evaluations);

export const getCommuneSummaries = () =>
  fetchOptionalJson<CommuneSummary[]>(DATA_FILES.communeSummary);

export const getPregeneratedReport = (settlementId: string) =>
  fetchOptionalJson<Report>(DATA_FILES.report(settlementId));

export const getPregeneratedAgentRun = (runId: string) =>
  fetchOptionalJson<AgentRun>(DATA_FILES.agentRun(runId));
