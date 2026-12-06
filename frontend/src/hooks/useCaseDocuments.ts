import { useCallback, useState } from 'react';
import { DOCUMENT_UPLOAD } from '../constants/caseFile';
import { caseFileApi, type CaseDocument } from '../services/api/caseFile';

export type DocumentEntry = CaseDocument & { error: 'tooLarge' | 'failed' | null };

const pendingEntry = (file: File): DocumentEntry => ({
  id: crypto.randomUUID(),
  name: file.name,
  sizeBytes: file.size,
  status: 'uploading',
  error: null,
});

export const useCaseDocuments = (settlementId: string) => {
  const [documents, setDocuments] = useState<DocumentEntry[]>([]);

  const patch = (id: string, next: Partial<DocumentEntry>) =>
    setDocuments((list) => list.map((item) => (item.id === id ? { ...item, ...next } : item)));

  const uploadOne = useCallback(
    async (file: File) => {
      const entry = pendingEntry(file);
      setDocuments((list) => [...list, entry]);
      if (file.size > DOCUMENT_UPLOAD.maxSizeBytes) {
        patch(entry.id, { status: 'failed', error: 'tooLarge' });
        return;
      }
      try {
        const stored = await caseFileApi.uploadDocument(settlementId, file);
        patch(entry.id, { ...stored, id: entry.id, error: null });
      } catch {
        patch(entry.id, { status: 'failed', error: 'failed' });
      }
    },
    [settlementId],
  );

  const upload = useCallback(
    (files: FileList | File[]) => Array.from(files).forEach(uploadOne),
    [uploadOne],
  );

  const remove = useCallback(
    (id: string) => setDocuments((list) => list.filter((item) => item.id !== id)),
    [],
  );

  return { documents, upload, remove };
};
