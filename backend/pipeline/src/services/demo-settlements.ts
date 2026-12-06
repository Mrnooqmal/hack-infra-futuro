import { readFileSync } from 'node:fs';
import type { Settlement } from '@hif/contracts';
import { CASE_FILE_DEMO_CONFIG } from '../constants/case-files.ts';
import { configPath, dataPath } from '../constants/paths.ts';
import { SETTLEMENTS_OUTPUT } from '../constants/sources.ts';
import type { SettlementLabel } from './legal-corpus-plan.ts';

const readJson = <Value>(path: string): Value => JSON.parse(readFileSync(path, 'utf-8')) as Value;

export const demoSettlementLabels = (): SettlementLabel[] => {
  const { cases } = readJson<{ cases: Array<{ settlement_id: string }> }>(
    configPath(CASE_FILE_DEMO_CONFIG),
  );
  const demoIds = new Set(cases.map((demoCase) => demoCase.settlement_id));
  return readJson<{ features: Array<{ properties: Settlement }> }>(dataPath(...SETTLEMENTS_OUTPUT))
    .features.map((feature) => feature.properties)
    .filter((settlement) => demoIds.has(settlement.id))
    .map(({ name, commune }) => ({ name, commune }));
};
