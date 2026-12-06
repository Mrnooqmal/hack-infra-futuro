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
