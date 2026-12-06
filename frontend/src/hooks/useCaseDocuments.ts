import { useCallback, useEffect, useRef, useState } from 'react';
import { DOCUMENT_UPLOAD } from '../constants/caseFile';
import {
  contentTypeOf,
  isInProgress,
  localEntry,
  mergeDocuments,
  problemOf,
  type DocumentEntry,
} from '../components/caseFile/documentModel';
import { caseFileApi } from '../services/api/caseFile';

export type { DocumentEntry };

export const useCaseDocuments = (settlementId: string) => {
  const [documents, setDocuments] = useState<DocumentEntry[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const dismissed = useRef(new Set<string>());

  const patch = (key: string, next: Partial<DocumentEntry>) =>
    setDocuments((list) => list.map((item) => (item.key === key ? { ...item, ...next } : item)));

  const refresh = useCallback(async () => {
    try {
      const server = await caseFileApi.listDocuments(settlementId);
      setDocuments((list) => mergeDocuments(list, server, dismissed.current));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, [settlementId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const inProgress = documents.some(isInProgress);

  useEffect(() => {
    if (!inProgress) return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (attempts > DOCUMENT_UPLOAD.maxPollAttempts) {
        clearInterval(timer);
        return;
      }
      void refresh();
    }, DOCUMENT_UPLOAD.pollIntervalMs);
    return () => clearInterval(timer);
  }, [inProgress, refresh]);

  const uploadOne = useCallback(
    async (file: File, stepId: string | null, batchId: string) => {
      const problem = problemOf(file);
      const entry = localEntry(file, problem, stepId, batchId);
      const contentType = contentTypeOf(file.name);
      setDocuments((list) => [...list, entry]);
      if (problem || !contentType) return;
      try {
        const ticket = await caseFileApi.registerDocument(settlementId, {
          file_name: file.name,
          content_type: contentType,
          size_bytes: file.size,
        });
        patch(entry.key, { documentId: ticket.document_id });
        await caseFileApi.putDocument(ticket, file);
        patch(entry.key, { status: 'processing' });
        void refresh();
      } catch {
        patch(entry.key, { status: 'failed', problem: 'uploadFailed' });
      }
    },
    [settlementId, refresh],
  );

  const upload = useCallback(
    (files: FileList | File[], stepId: string | null = null) => {
      const batchId = crypto.randomUUID();
      Array.from(files).forEach((file) => void uploadOne(file, stepId, batchId));
    },
    [uploadOne],
  );

  const remove = useCallback((key: string) => {
    setDocuments((list) => {
      const target = list.find((item) => item.key === key);
      if (target?.documentId) dismissed.current.add(target.documentId);
      return list.filter((item) => item.key !== key);
    });
  }, []);

  return { documents, loadFailed, upload, remove, refresh };
};
