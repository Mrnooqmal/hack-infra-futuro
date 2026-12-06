import type { ApiError, CaseDocument, DocumentReview } from '@hif/contracts';
import type { DocumentChecklists } from '../../config/document-checklists';
import { EXTRACTION_ERROR_CODES } from '../../constants/case-documents';
import {
  EXTRACTION_ERROR_MESSAGES,
  GENERIC_EXTRACTION_ERROR,
} from '../../constants/case-document-messages';
import { DOCUMENT_RETIRED_REASON, DOCUMENT_STATUS } from '../../constants/document-uploads';
import { isActiveDocument } from '../../repositories/document-lifecycle';
import type { Logger } from '../../logging/logger';
import {
  cleanTextObjectKey,
  originalObjectKey,
  type DocumentLocation,
} from '../../repositories/case-document-keys';
import type { CaseDocumentsRepository } from '../../repositories/case-documents-repository';
import type { DocumentObjectStore } from '../../repositories/document-object-store';
import { documentSlug, documentTitle } from '../document-uploads/document-identity';
import type { DocumentClassifier } from '../../integrations/anthropic/document-classifier';
import { VERDICTS } from '../../constants/document-review';
import { buildDocumentReview, type AgentIdentification } from './build-document-review';
import type { CaseLandLoader } from './case-land';
import { DocumentExtractionError, extractDocument } from './extract-document';

export interface ProcessDocumentDeps {
  documents: CaseDocumentsRepository;
  objects: DocumentObjectStore;
  readScannedPdf: (bytes: Uint8Array) => Promise<string>;
  classifyDocument: DocumentClassifier;
  checklists: DocumentChecklists;
  loadLand: CaseLandLoader;
  documentsPrefix: string;
  maxBytes: number;
  maxReceives: number;
  now: () => Date;
  logger: Logger;
}

export interface ProcessDocumentContext {
  traceId: string;
  receiveCount: number;
}

export type ProcessDocumentOutcome = 'ready' | 'failed' | 'skipped' | 'missing';

const FINISHED_STATUSES: string[] = [DOCUMENT_STATUS.ready, DOCUMENT_STATUS.failed];

type ReviewInput = Omit<Parameters<typeof buildDocumentReview>[0], 'agentIdentification'>;

const reviewInput = async (
  document: CaseDocument,
  text: string,
  deps: ProcessDocumentDeps,
): Promise<ReviewInput> => {
  const location = { settlementId: document.settlement_id, documentId: document.document_id };
  const reviewedAt = deps.now().toISOString();
  return {
    document: {
      slug: documentSlug(location),
      source_id: document.source_id,
      title: documentTitle(document),
      text,
      retrieved_at: reviewedAt,
    },
    checklists: deps.checklists,
    land: await deps.loadLand(document.settlement_id),
    reviewedAt,
  };
};

const logFields = (document: CaseDocument) => ({
  settlement_id: document.settlement_id,
  document_id: document.document_id,
});

const classifyOrSkip = async (
  document: CaseDocument,
  text: string,
  deps: ProcessDocumentDeps,
): Promise<AgentIdentification | null> => {
  try {
    const classification = await deps.classifyDocument(text);
    deps.logger.info('document_classified_by_agent', {
      ...logFields(document),
      checklist_id: classification?.checklistId ?? null,
      discarded: classification === null,
    });
    return (
      classification && { checklistId: classification.checklistId, note: classification.reason }
    );
  } catch (error) {
    deps.logger.error('document_classification_failed', {
      ...logFields(document),
      error: error instanceof Error ? error.name : 'unknown',
    });
    return null;
  }
};

const reviewWithFallback = async (
  document: CaseDocument,
  input: ReviewInput,
  deps: ProcessDocumentDeps,
): Promise<DocumentReview> => {
  const byText = buildDocumentReview(input);
  if (byText.verdict !== VERDICTS.unidentified) {
    return byText;
  }
  const agentIdentification = await classifyOrSkip(document, input.document.text, deps);
  return agentIdentification ? buildDocumentReview({ ...input, agentIdentification }) : byText;
};

const reviewOrSkip = async (
  document: CaseDocument,
  text: string,
  deps: ProcessDocumentDeps,
): Promise<DocumentReview | undefined> => {
  try {
    return await reviewWithFallback(document, await reviewInput(document, text, deps), deps);
  } catch (error) {
    deps.logger.error('document_review_failed', {
      ...logFields(document),
      error: error instanceof Error ? error.name : 'unknown',
    });
    return undefined;
  }
};

const retirePrevious = async (document: CaseDocument, deps: ProcessDocumentDeps): Promise<void> => {
  if (!document.replaces_document_id) {
    return;
  }
  const retired = await deps.documents.retire(
    document.settlement_id,
    document.replaces_document_id,
    {
      reason: DOCUMENT_RETIRED_REASON.replaced,
      replacedBy: document.document_id,
      at: deps.now().toISOString(),
    },
  );
  if (retired) {
    deps.logger.info('document_version_replaced', {
      settlement_id: document.settlement_id,
      document_id: document.replaces_document_id,
      replaced_by: document.document_id,
    });
  }
};

const extractAndStore = async (
  document: CaseDocument,
  deps: ProcessDocumentDeps,
): Promise<void> => {
  const { settlement_id: settlementId, document_id: documentId } = document;
  const originalKey = originalObjectKey(deps.documentsPrefix, settlementId, documentId);
  const size = await deps.objects.sizeOf(originalKey);
  if (size === null) {
    throw new Error('Original object not found');
  }
  if (size > deps.maxBytes) {
    throw new DocumentExtractionError(EXTRACTION_ERROR_CODES.tooLarge);
  }
  const bytes = await deps.objects.readBytes(originalKey);
  const result = await extractDocument(
    { bytes, contentType: document.content_type },
    { maxBytes: deps.maxBytes, readScannedPdf: deps.readScannedPdf },
  );
  await deps.objects.writeText(
    cleanTextObjectKey(deps.documentsPrefix, settlementId, documentId),
    result.text,
  );
  const review = await reviewOrSkip(document, result.text, deps);
  const completed = await deps.documents.complete(settlementId, documentId, {
    extraction: result.extraction,
    pages: result.pages,
    review,
    updatedAt: deps.now().toISOString(),
  });
  if (completed) {
    await retirePrevious(document, deps);
  }
  deps.logger.info('document_extracted', {
    settlement_id: settlementId,
    document_id: documentId,
    extraction: result.extraction,
    pages: result.pages,
    size_bytes: size,
    verdict: review?.verdict ?? null,
    state_updated: completed,
  });
};

const markFailed = async (
  location: DocumentLocation,
  error: Pick<ApiError, 'code' | 'message'>,
  context: ProcessDocumentContext,
  deps: ProcessDocumentDeps,
): Promise<void> => {
  await deps.documents.fail(location.settlementId, location.documentId, {
    error: { ...error, trace_id: context.traceId },
    updatedAt: deps.now().toISOString(),
  });
  deps.logger.error('document_extraction_failed', {
    settlement_id: location.settlementId,
    document_id: location.documentId,
    code: error.code,
  });
};

const handleFailure = async (
  error: unknown,
  location: DocumentLocation,
  context: ProcessDocumentContext,
  deps: ProcessDocumentDeps,
): Promise<ProcessDocumentOutcome> => {
  if (error instanceof DocumentExtractionError) {
    await markFailed(
      location,
      { code: error.code, message: EXTRACTION_ERROR_MESSAGES[error.code] },
      context,
      deps,
    );
    return 'failed';
  }
  if (context.receiveCount >= deps.maxReceives) {
    await markFailed(location, GENERIC_EXTRACTION_ERROR, context, deps);
    return 'failed';
  }
  deps.logger.error('document_extraction_retry', {
    settlement_id: location.settlementId,
    document_id: location.documentId,
    error: error instanceof Error ? error.name : 'unknown',
    receives: context.receiveCount,
  });
  throw error;
};

export const processCaseDocument = async (
  location: DocumentLocation,
  context: ProcessDocumentContext,
  deps: ProcessDocumentDeps,
): Promise<ProcessDocumentOutcome> => {
  const document = await deps.documents.get(location.settlementId, location.documentId);
  if (!document) {
    deps.logger.info('document_event_without_record', { document_id: location.documentId });
    return 'missing';
  }
  if (!isActiveDocument(document)) {
    deps.logger.info('document_retired_skipped', { document_id: location.documentId });
    return 'skipped';
  }
  if (FINISHED_STATUSES.includes(document.status)) {
    if (document.status === DOCUMENT_STATUS.ready) {
      await retirePrevious(document, deps);
    }
    deps.logger.info('document_already_finished', {
      document_id: location.documentId,
      status: document.status,
    });
    return 'skipped';
  }
  const claimed = await deps.documents.markProcessing(
    location.settlementId,
    location.documentId,
    deps.now().toISOString(),
  );
  if (!claimed) {
    return 'skipped';
  }
  try {
    await extractAndStore(document, deps);
    return 'ready';
  } catch (error) {
    return handleFailure(error, location, context, deps);
  }
};
