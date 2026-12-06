import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import prompt from '../../../prompts/case-documents/classify-document.json' with { type: 'json' };
import type { DocumentChecklists } from '../../config/document-checklists';
import { DOCUMENT_CLASSIFICATION } from '../../constants/case-documents';

export interface DocumentClassification {
  checklistId: string | null;
  reason: string;
}

export type DocumentClassifier = (text: string) => Promise<DocumentClassification | null>;

export interface DocumentClassifierOptions {
  client: Pick<Anthropic, 'messages'>;
  model: string;
  checklists: DocumentChecklists;
}

const outputSchema = z.object({
  checklist_id: z.string().min(1),
  reason: z.string().min(1),
});

const catalogOf = (checklists: DocumentChecklists) =>
  Object.entries(checklists).map(([id, checklist]) => ({
    id,
    title: checklist.title,
    issuer: checklist.issuer,
    identify_by: checklist.identify_by,
  }));

const classificationTool = (checklistIds: string[]): Anthropic.Tool => ({
  name: prompt.tool_name,
  description: prompt.tool_description,
  input_schema: {
    type: 'object',
    properties: {
      checklist_id: {
        type: 'string',
        enum: [...checklistIds, DOCUMENT_CLASSIFICATION.noChecklist],
        description: prompt.checklist_field_description,
      },
      reason: {
        type: 'string',
        maxLength: DOCUMENT_CLASSIFICATION.reasonMaxChars,
        description: prompt.reason_field_description,
      },
    },
    required: ['checklist_id', 'reason'],
  },
});

const userContent = (text: string, checklists: DocumentChecklists): string =>
  JSON.stringify({
    catalog: catalogOf(checklists),
    document_excerpt: text.slice(0, DOCUMENT_CLASSIFICATION.excerptChars),
  });

const toClassification = (
  input: unknown,
  checklists: DocumentChecklists,
): DocumentClassification | null => {
  const parsed = outputSchema.safeParse(input);
  if (!parsed.success) {
    return null;
  }
  const { checklist_id: checklistId, reason } = parsed.data;
  const known = Object.hasOwn(checklists, checklistId);
  if (!known && checklistId !== DOCUMENT_CLASSIFICATION.noChecklist) {
    return null;
  }
  return {
    checklistId: known ? checklistId : null,
    reason: reason.slice(0, DOCUMENT_CLASSIFICATION.reasonMaxChars),
  };
};

export const createDocumentClassifier =
  ({ client, model, checklists }: DocumentClassifierOptions): DocumentClassifier =>
  async (text) => {
    const message = await client.messages.create(
      {
        model,
        max_tokens: DOCUMENT_CLASSIFICATION.maxTokens,
        system: prompt.instruction,
        tools: [classificationTool(Object.keys(checklists))],
        tool_choice: { type: 'tool', name: prompt.tool_name },
        messages: [{ role: 'user', content: userContent(text, checklists) }],
      },
      { timeout: DOCUMENT_CLASSIFICATION.timeoutMs },
    );
    const call = message.content.find(
      (block) => block.type === 'tool_use' && block.name === prompt.tool_name,
    );
    return call?.type === 'tool_use' ? toClassification(call.input, checklists) : null;
  };
