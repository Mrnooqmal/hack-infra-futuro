import type { Land } from '@hif/contracts';
import type { PublishedData } from '../../repositories/published-data-repository';

export interface CaseLandLoaderOptions {
  published: Pick<PublishedData, 'lands'>;
  landIds: ReadonlyMap<string, string | null>;
}

export class CaseLandNotFoundError extends Error {
  override readonly name = 'CaseLandNotFoundError';
}

export type CaseLandLoader = (settlementId: string) => Promise<Land | null>;

export const createCaseLandLoader =
  ({ published, landIds }: CaseLandLoaderOptions): CaseLandLoader =>
  async (settlementId) => {
    const landId = landIds.get(settlementId) ?? null;
    if (landId === null) {
      return null;
    }
    const lands = await published.lands();
    const land = lands.find((candidate) => candidate.id === landId);
    if (!land) {
      throw new CaseLandNotFoundError('Configured land is not in the published data');
    }
    return land;
  };
