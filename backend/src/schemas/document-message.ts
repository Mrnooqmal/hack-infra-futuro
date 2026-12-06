import { z } from 'zod';
import { DOCUMENTS_CHANGED_MESSAGE_TYPE } from '../constants/document-uploads';

export const documentsChangedSchema = z.object({
  type: z.literal(DOCUMENTS_CHANGED_MESSAGE_TYPE),
  settlement_id: z.string().min(1),
});

export type DocumentsChangedMessage = z.infer<typeof documentsChangedSchema>;

const parseJson = (body: string): unknown => {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
};

export const parseDocumentsChanged = (body: string): DocumentsChangedMessage | null => {
  const parsed = documentsChangedSchema.safeParse(parseJson(body));
  return parsed.success ? parsed.data : null;
};
