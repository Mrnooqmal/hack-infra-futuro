import { DOCUMENT_FILE_EXTENSION, PUBLISHED_DOCUMENTS_FOLDER } from '../../constants/documents';
import type { TextStore } from '../../repositories/text-store';

export interface PublishedDocumentLoaderOptions {
  store: TextStore;
  prefix: string;
}

export const createPublishedDocumentLoader =
  ({ store, prefix }: PublishedDocumentLoaderOptions) =>
  async (slug: string): Promise<string> => {
    const key = `${prefix}${PUBLISHED_DOCUMENTS_FOLDER}${slug}${DOCUMENT_FILE_EXTENSION}`;
    const text = await store.getText(key);
    if (text === null) {
      throw new Error(`Published document ${key} is missing`);
    }
    return text;
  };
