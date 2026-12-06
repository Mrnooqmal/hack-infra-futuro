import {
  DOCUMENT_CLEAN_TEXT_OBJECT,
  DOCUMENT_ORIGINAL_OBJECT,
} from '../constants/document-uploads';

const documentFolder = (prefix: string, settlementId: string, documentId: string): string =>
  `${prefix}${settlementId}/${documentId}/`;

export const originalObjectKey = (
  prefix: string,
  settlementId: string,
  documentId: string,
): string => `${documentFolder(prefix, settlementId, documentId)}${DOCUMENT_ORIGINAL_OBJECT}`;

export const cleanTextObjectKey = (
  prefix: string,
  settlementId: string,
  documentId: string,
): string => `${documentFolder(prefix, settlementId, documentId)}${DOCUMENT_CLEAN_TEXT_OBJECT}`;

export interface DocumentLocation {
  settlementId: string;
  documentId: string;
}

const DOCUMENT_ID_PATTERN = /^[a-z0-9-]+$/;

export const parseOriginalObjectKey = (prefix: string, key: string): DocumentLocation | null => {
  if (!key.startsWith(prefix)) {
    return null;
  }
  const [settlementId, documentId, object, ...rest] = key.slice(prefix.length).split('/');
  if (
    !settlementId ||
    !documentId ||
    object !== DOCUMENT_ORIGINAL_OBJECT ||
    rest.length > 0 ||
    !DOCUMENT_ID_PATTERN.test(documentId)
  ) {
    return null;
  }
  return { settlementId, documentId };
};
