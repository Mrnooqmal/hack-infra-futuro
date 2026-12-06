import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Evaluation, Report, Source } from '@hif/contracts';
import { rulesEngineSource } from '../../src/services/case-file-agent/rules-engine-source';
import { procedureTemplates } from '../../pipeline/src/sources/procedure-templates.ts';
import type { ReviewedDocument } from '../../src/services/report-updates/document-verdicts';
import { finalizeReport } from '../../src/services/report-updates/finalize-report';

export const NOW = new Date('2026-12-06T12:00:00.000Z');
export const LATER = new Date('2026-12-06T12:05:00.000Z');
export const SETTLEMENT_ID = 'cnc2022-510994';
export const CIP_STEP = 'confirm_residential_use';
export const OWNERSHIP_STEP = 'confirm_fiscal_ownership';
export const PERMIT_STEP = 'building_permit';

const repoFile = (path: string): string => resolve(import.meta.dirname, '../../..', path);

export const knownSources = (): Source[] =>
  JSON.parse(readFileSync(repoFile('data/processed/sources.json'), 'utf-8')) as Source[];

export const publishedReport = (): Report =>
  JSON.parse(
    readFileSync(repoFile(`data/processed/reports/${SETTLEMENT_ID}.json`), 'utf-8'),
  ) as Report;

const PERMIT_ORDER = 5;
const RISK_SOURCES = ['web:serviu-riesgo-incendios-amv', 'web:sernageomin-remociones-2005'];

const evaluation = (): Evaluation => {
  const all = JSON.parse(
    readFileSync(repoFile('data/processed/evaluations.json'), 'utf-8'),
  ) as Evaluation[];
  const found = all.find((item) => item.settlement_id === SETTLEMENT_ID);
  if (!found) {
    throw new Error(`No evaluation for ${SETTLEMENT_ID}`);
  }
  return found;
};

export const baseReport = (): Report =>
  finalizeReport({
    report: publishedReport(),
    stepKeys: procedureTemplates.templates.fiscal_residential,
    riskLocks: [{ order: PERMIT_ORDER, sourceIds: RISK_SOURCES }],
    documents: [],
    knownSources: knownSources(),
    rulesEngineSource: rulesEngineSource(evaluation()),
    now: NOW,
  });

type Verdict = ReviewedDocument['review']['verdict'];

export const reviewed = (
  documentId: string,
  verdict: Verdict,
  stepIds: string[],
  reviewedAt = NOW.toISOString(),
): ReviewedDocument => ({
  document_id: documentId,
  source_id: `uploaded_document:${SETTLEMENT_ID}-${documentId}`,
  review: {
    checklist_id: 'cip',
    title: 'Certificado de informaciones previas',
    step_ids: stepIds,
    verdict,
    reviewed_at: reviewedAt,
    items: [
      {
        id: 'rol',
        requirement: 'Rol de avalúo del predio',
        expected: '2223-21',
        found: verdict === 'does_not_meet' ? '1500-3' : '2223-21',
        result: verdict === 'does_not_meet' ? 'mismatch' : 'ok',
        source_id: 'uploaded_document:oguc-art1.4.4',
      },
      {
        id: 'riesgo',
        requirement: 'Áreas de riesgo del plan regulador',
        expected: null,
        found: null,
        result: verdict === 'meets_with_observations' ? 'missing' : 'ok',
        source_id: 'uploaded_document:oguc-art1.4.4',
      },
    ],
  },
});

export const stepById = (report: Report, stepId: string) => {
  const step = report.procedure_route?.steps.find((candidate) => candidate.step_id === stepId);
  if (!step) {
    throw new Error(`Step ${stepId} not found`);
  }
  return step;
};
