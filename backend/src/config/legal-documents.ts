import type { Source } from '@hif/contracts';
import { z } from 'zod';
import legalDocumentsFile from '../../../config/legal-documents.json' with { type: 'json' };
import { readableDocumentSources } from '../../pipeline/src/services/readable-documents.ts';

const legalDocumentsSchema = z.object({
  documents: z
    .array(
      z.object({
        slug: z.string().min(1),
        title: z.string().min(1),
        reference: z.string(),
        official_url: z.string(),
        extract_url: z.string(),
        data_date: z.string().nullable(),
        retrieved_at: z.string(),
      }),
    )
    .min(1),
});

export const loadDocumentSources = (source: unknown = legalDocumentsFile): Source[] =>
  readableDocumentSources(legalDocumentsSchema.parse(source).documents, [], () => true);
