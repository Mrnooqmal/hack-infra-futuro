import type { CaseDocument, Report, VoiceQueryResponse } from '@hif/contracts';
import { CASE_ASSISTANT_LIMITS, CASE_ASSISTANT_TEXTS } from '../../constants/case-assistant';
import { JOB_STATUS } from '../../constants/reports';
import type { CaseAssistantModel } from '../../integrations/anthropic/case-assistant';
import type { Logger } from '../../logging/logger';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import type { ReportArtifactsRepository } from '../../repositories/report-artifacts-repository';
import type { ReportJobsQuery } from '../../repositories/report-jobs-repository';
import { caseContext } from './case-context';

export interface AnswerQuestionDeps {
  query: ReportJobsQuery;
  artifacts: Pick<ReportArtifactsRepository, 'getReport'>;
  documents: Pick<CaseDocumentsRepository, 'listBySettlement'>;
  ask: CaseAssistantModel;
  logger: Logger;
}

const fixed = (answer: string): VoiceQueryResponse => ({ answer, source_ids: [] });

const currentReport = async (
  settlementId: string,
  deps: AnswerQuestionDeps,
): Promise<Report | null> => {
  const job = await deps.query.latestForSettlement(settlementId);
  return job && job.status === JOB_STATUS.done ? deps.artifacts.getReport(job.report_id) : null;
};

const citedSources = (sourceIds: string[], report: Report): string[] => {
  const known = new Set(report.sources.map((source) => source.id));
  return [...new Set(sourceIds)]
    .filter((id) => known.has(id))
    .slice(0, CASE_ASSISTANT_LIMITS.sourcesPerAnswer);
};

const logOutcome = (
  deps: AnswerQuestionDeps,
  settlementId: string,
  outcome: string,
  extra: Record<string, number> = {},
): void =>
  deps.logger.info('case_question_answered', { settlement_id: settlementId, outcome, ...extra });

const modelAnswer = async (
  settlementId: string,
  question: string,
  report: Report,
  documents: CaseDocument[],
  deps: AnswerQuestionDeps,
): Promise<VoiceQueryResponse> => {
  const answer = await deps.ask(caseContext(report, documents), question);
  if (!answer || !answer.answerable) {
    logOutcome(deps, settlementId, answer ? 'out_of_scope' : 'discarded');
    return fixed(CASE_ASSISTANT_TEXTS.outOfScope);
  }
  const sourceIds = citedSources(answer.sourceIds, report);
  const dropped = new Set(answer.sourceIds).size - sourceIds.length;
  if (sourceIds.length === 0 || answer.answer.trim().length === 0) {
    logOutcome(deps, settlementId, 'unsupported', { dropped_sources: dropped });
    return fixed(CASE_ASSISTANT_TEXTS.unsupported);
  }
  logOutcome(deps, settlementId, 'answered', {
    sources: sourceIds.length,
    dropped_sources: dropped,
  });
  return { answer: answer.answer.trim(), source_ids: sourceIds };
};

export const answerCaseQuestion = async (
  settlementId: string,
  question: string,
  deps: AnswerQuestionDeps,
): Promise<VoiceQueryResponse> => {
  const report = await currentReport(settlementId, deps);
  if (!report) {
    logOutcome(deps, settlementId, 'no_report');
    return fixed(CASE_ASSISTANT_TEXTS.noReport);
  }
  const documents = await deps.documents.listBySettlement(settlementId);
  return modelAnswer(settlementId, question, report, documents, deps);
};
