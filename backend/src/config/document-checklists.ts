import { z } from 'zod';
import checklistsFile from '../../../config/document-checklists.json' with { type: 'json' };

const checklistItemSchema = z.object({
  id: z.string().min(1),
  requirement: z.string().min(1),
  cross_check: z.string().min(1).optional(),
  source_id: z.string().min(1),
});

const checklistSchema = z.object({
  title: z.string().min(1),
  issuer: z.string().min(1),
  identify_by: z.array(z.string().min(1)).min(1),
  validity: z.object({ rule: z.string().min(1), source_id: z.string().min(1) }),
  items: z.array(checklistItemSchema).min(1),
});

const checklistsSchema = z.object({ checklists: z.record(z.string(), checklistSchema) });

export type DocumentChecklist = z.infer<typeof checklistSchema>;
export type DocumentChecklists = Record<string, DocumentChecklist>;

export const loadDocumentChecklists = (source: unknown = checklistsFile): DocumentChecklists =>
  checklistsSchema.parse(source).checklists;
