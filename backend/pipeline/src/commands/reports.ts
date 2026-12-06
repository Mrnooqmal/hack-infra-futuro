import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Evaluation, Source } from '@hif/contracts';
import { getConfig } from '../config/index.ts';
import {
  CASE_FILE_DELIVERIES_SUBDIR,
  CASE_FILE_DEMO_CONFIG,
  DEMO_CIP_AFTER_DIR,
  PROCESSED_DIR,
  REPORT_SCHEMA,
  REPORTS_SUBDIR,
  WITH_CASE_DOCUMENTS_FLAG,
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

const withCaseDocuments = process.argv.slice(2).includes(WITH_CASE_DOCUMENTS_FLAG);
const outputRoot = withCaseDocuments ? DEMO_CIP_AFTER_DIR : PROCESSED_DIR;
const reportsDir = dataPath(...outputRoot, REPORTS_SUBDIR);

const deliveryPath = (settlementId: string): string =>
  join(dataPath(...outputRoot, CASE_FILE_DELIVERIES_SUBDIR), `${settlementId}.json`);

const deliveryFor = (settlementId: string): DeliveryRecord =>
  readJson<DeliveryRecord>(deliveryPath(settlementId));

const main = (): void => {
  getConfig();
  const { cases } = readJson<{ cases: Array<{ settlement_id: string }> }>(
    configPath(CASE_FILE_DEMO_CONFIG),
  );
  const evaluations = readJson<Evaluation[]>(dataPath(...EVALUATIONS_OUTPUT));
  const knownSources = readJson<Source[]>(dataPath(...SOURCES_OUTPUT));
  const generatedAt = new Date().toISOString();
  const selected = withCaseDocuments
    ? cases.filter(({ settlement_id }) => existsSync(deliveryPath(settlement_id)))
    : cases;
  const reports = selected.map(({ settlement_id }) =>
    buildReport({
      evaluation: evaluationFor(evaluations, settlement_id),
      record: deliveryFor(settlement_id),
      knownSources,
      generatedAt,
    }),
  );
  assertContract(REPORT_SCHEMA, reports, 'reports');
  mkdirSync(reportsDir, { recursive: true });
  reports.forEach((report) => {
    const file = join(reportsDir, `${report.settlement_id}.json`);
    writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
    console.log(JSON.stringify({ settlement_id: report.settlement_id, file }));
  });
};

main();
