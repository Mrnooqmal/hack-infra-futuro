import type { CaseDocument, DocumentReview, DocumentUploadRequest } from '@hif/contracts';
import { DOCUMENT_CONTENT_TYPES, DOCUMENT_UPLOAD } from '../../constants/caseFile';

export type DocumentProblem = 'tooLarge' | 'unsupported' | 'uploadFailed' | 'incomplete';

export type DocumentStatus = 'uploading' | CaseDocument['status'];

export type DocumentEntry = {
  key: string;
  documentId: string | null;
  fileName: string | null;
  sizeBytes: number;
  status: DocumentStatus;
  problem: DocumentProblem | null;
  serverMessage: string | null;
  extraction: CaseDocument['extraction'];
  pages: number | null;
  updatedAt: string | null;
  review: DocumentReview | null;
  sourceId: string | null;
  stepId: string | null;
  batchId: string | null;
  addedAt: number;
  version: number;
  replacesDocumentId: string | null;
};

const IN_PROGRESS: DocumentStatus[] = ['uploading', 'pending_upload', 'processing'];

export const contentTypeOf = (fileName: string): DocumentUploadRequest['content_type'] | null => {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return null;
  return DOCUMENT_CONTENT_TYPES[fileName.slice(dot).toLowerCase()] ?? null;
};

export const problemOf = (file: File): DocumentProblem | null => {
  if (!contentTypeOf(file.name)) return 'unsupported';
  if (file.size > DOCUMENT_UPLOAD.maxSizeBytes) return 'tooLarge';
  return null;
};

export const localEntry = (
  file: File,
  problem: DocumentProblem | null,
  stepId: string | null = null,
  batchId: string | null = null,
  replacesDocumentId: string | null = null,
): DocumentEntry => ({
  key: crypto.randomUUID(),
  documentId: null,
  fileName: file.name,
  sizeBytes: file.size,
  status: problem ? 'failed' : 'uploading',
  problem,
  serverMessage: null,
  extraction: null,
  pages: null,
  updatedAt: null,
  review: null,
  sourceId: null,
  stepId,
  batchId,
  addedAt: Date.now(),
  version: 1,
  replacesDocumentId,
});

const fromServer = (doc: CaseDocument, local: DocumentEntry | undefined): DocumentEntry => {
  const abandoned = doc.status === 'pending_upload' && !local;
  return {
    key: local?.key ?? doc.document_id,
    documentId: doc.document_id,
    fileName: doc.file_name ?? local?.fileName ?? null,
    sizeBytes: doc.size_bytes,
    status: abandoned ? 'failed' : doc.status,
    problem: abandoned ? 'incomplete' : null,
    serverMessage: doc.status === 'failed' ? (doc.error?.message ?? null) : null,
    extraction: doc.extraction ?? null,
    pages: doc.pages ?? null,
    updatedAt: doc.updated_at,
    review: doc.review ?? null,
    sourceId: doc.source_id,
    stepId: local?.stepId ?? null,
    batchId: local?.batchId ?? null,
    addedAt: local?.addedAt ?? Date.parse(doc.created_at),
    version: doc.version ?? 1,
    replacesDocumentId: doc.replaces_document_id ?? local?.replacesDocumentId ?? null,
  };
};

export const mergeDocuments = (
  local: DocumentEntry[],
  server: CaseDocument[],
  dismissed: ReadonlySet<string>,
): DocumentEntry[] => {
  const byId = new Map(
    local.flatMap((entry) => (entry.documentId ? [[entry.documentId, entry] as const] : [])),
  );
  const serverIds = new Set(server.map((doc) => doc.document_id));
  const listed = server
    .filter((doc) => !dismissed.has(doc.document_id))
    .map((doc) => {
      const mine = byId.get(doc.document_id);
      return mine?.problem ? mine : fromServer(doc, mine);
    });
  const unlisted = local.filter((entry) => !entry.documentId || !serverIds.has(entry.documentId));
  return [...listed, ...unlisted];
};

export const isInProgress = (entry: DocumentEntry) =>
  !entry.problem && IN_PROGRESS.includes(entry.status);

export const countUnread = (entries: DocumentEntry[], reportGeneratedAt: string | null) => {
  const since = reportGeneratedAt ? Date.parse(reportGeneratedAt) : Number.NEGATIVE_INFINITY;
  return entries.filter(
    (entry) =>
      entry.status === 'ready' && entry.updatedAt !== null && Date.parse(entry.updatedAt) > since,
  ).length;
};

export const followAfterSuccess = async (
  action: () => Promise<boolean>,
  follow: () => void,
): Promise<boolean> => {
  const done = await action();
  if (done) follow();
  return done;
};
