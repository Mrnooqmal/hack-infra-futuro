import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Evaluation, Source } from '@hif/contracts';
import { getConfig } from '../config/index.ts';
import {
  CASE_FILE_DELIVERIES_DIR,
  CASE_FILE_DEMO_CONFIG,
  REPORT_SCHEMA,
  REPORTS_DIR,
} from '../constants/case-files.ts';
import { EVALUATIONS_OUTPUT } from '../constants/engine.ts';
import { configPath, dataPath } from '../constants/paths.ts';
import { SOURCES_OUTPUT } from '../constants/sources.ts';
import { assertContract } from '../schemas/contracts.ts';
import { buildReport, type DeliveryRecord } from '../services/report-builder.ts';

const readJson = <Value>(path: string): Value => JSON.parse(readFileSync(path, 'utf-8')) as Value;

const evaluationFor = (evaluations: Evaluation[], settlementId: string): Evaluation => {
  const evaluation = evaluations.find((item) => item.settlement_id === settlementId);
  if (!evaluation) {
    throw new Error(`Missing evaluation for ${settlementId}`);
  }
  return evaluation;
};

const deliveryFor = (settlementId: string): DeliveryRecord =>
  readJson<DeliveryRecord>(join(dataPath(...CASE_FILE_DELIVERIES_DIR), `${settlementId}.json`));

const main = (): void => {
  getConfig();
  const { cases } = readJson<{ cases: Array<{ settlement_id: string }> }>(
    configPath(CASE_FILE_DEMO_CONFIG),
  );
  const evaluations = readJson<Evaluation[]>(dataPath(...EVALUATIONS_OUTPUT));
  const knownSources = readJson<Source[]>(dataPath(...SOURCES_OUTPUT));
  const generatedAt = new Date().toISOString();
  const reports = cases.map(({ settlement_id }) =>
    buildReport({
      evaluation: evaluationFor(evaluations, settlement_id),
      record: deliveryFor(settlement_id),
      knownSources,
      generatedAt,
    }),
  );
  assertContract(REPORT_SCHEMA, reports, 'reports');
  mkdirSync(dataPath(...REPORTS_DIR), { recursive: true });
  reports.forEach((report) => {
    const file = join(dataPath(...REPORTS_DIR), `${report.settlement_id}.json`);
    writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
    console.log(JSON.stringify({ settlement_id: report.settlement_id, file }));
  });
};

main();
