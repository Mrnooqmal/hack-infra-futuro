import type { Evaluation, Land, Settlement, Source } from '@hif/contracts';
import { ERRORS } from '../../constants/errors';
import { AppError } from '../../errors/app-error';
import type { PublishedData } from '../../repositories/published-data-repository';
import type { AvailableDocument, AvailableNorm } from '../case-file-agent/run-agent';

export interface CaseData {
  settlement: Settlement;
  land: Land | null;
  evaluation: Evaluation;
  sources: Source[];
  norms: AvailableNorm[];
  documents: AvailableDocument[];
}

export interface CaseDataSource {
  load: (settlementId: string, landId: string | null) => Promise<CaseData>;
}

export interface PublishedCaseDataOptions {
  published: PublishedData;
  listNorms: () => Promise<AvailableNorm[]>;
  documents: AvailableDocument[];
  listCaseDocuments: (settlementId: string) => Promise<AvailableDocument[]>;
}

const required = <Item>(item: Item | undefined): Item => {
  if (item === undefined) {
    throw new AppError(ERRORS.caseNotFound);
  }
  return item;
};

export const createPublishedCaseDataSource = ({
  published,
  listNorms,
  documents,
  listCaseDocuments,
}: PublishedCaseDataOptions): CaseDataSource => ({
  load: async (settlementId, landId) => {
    const [settlements, lands, evaluations, sources, norms, caseDocuments] = await Promise.all([
      published.settlements(),
      published.lands(),
      published.evaluations(),
      published.sources(),
      listNorms(),
      listCaseDocuments(settlementId),
    ]);
    return {
      settlement: required(settlements.find((item) => item.id === settlementId)),
      land: landId === null ? null : required(lands.find((item) => item.id === landId)),
      evaluation: required(evaluations.find((item) => item.settlement_id === settlementId)),
      sources,
      norms,
      documents: [...documents, ...caseDocuments],
    };
  },
});
