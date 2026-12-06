import type { Evaluation, Land, Report, Settlement } from '@hif/contracts';
import evaluationExample from '../../../../docs/CONTRACTS/examples/evaluation.example.json' with { type: 'json' };
import landExample from '../../../../docs/CONTRACTS/examples/land.example.json' with { type: 'json' };
import reportExample from '../../../../docs/CONTRACTS/examples/report.example.json' with { type: 'json' };
import settlementExample from '../../../../docs/CONTRACTS/examples/settlement.example.json' with { type: 'json' };
import type { CaseData, CaseDataSource } from '../../../src/services/report-worker/case-data';

export const SETTLEMENT_ID = settlementExample.id;
export const LAND_ID = landExample.id;

export const fictionalCase = (overrides: Partial<CaseData> = {}): CaseData => ({
  settlement: settlementExample as Settlement,
  land: landExample as unknown as Land,
  evaluation: evaluationExample as Evaluation,
  sources: (reportExample as unknown as Report).sources,
  norms: [],
  documents: [],
  caseDocumentTexts: [],
  ...overrides,
});

export const fixedCaseData = (data: CaseData = fictionalCase()): CaseDataSource => ({
  load: async () => data,
});
