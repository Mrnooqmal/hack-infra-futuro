import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import prompt from '../../../prompts/case-assistant/answer.json' with { type: 'json' };
import { CASE_ASSISTANT_LIMITS } from '../../constants/case-assistant';

export interface AssistantAnswer {
  answerable: boolean;
  answer: string;
  sourceIds: string[];
}

export type CaseAssistantModel = (
  caseContext: unknown,
  question: string,
) => Promise<AssistantAnswer | null>;

export interface CaseAssistantModelOptions {
  client: Pick<Anthropic, 'messages'>;
  model: string;
}

const outputSchema = z.object({
  answerable: z.boolean(),
  answer: z.string(),
  source_ids: z.array(z.string()),
});

const answerTool: Anthropic.Tool = {
  name: prompt.tool_name,
  description: prompt.tool_description,
  input_schema: {
    type: 'object',
    properties: {
      answerable: { type: 'boolean', description: prompt.answerable_description },
      answer: {
        type: 'string',
        maxLength: CASE_ASSISTANT_LIMITS.answerMaxChars,
        description: prompt.answer_description,
      },
      source_ids: {
        type: 'array',
        items: { type: 'string' },
        description: prompt.source_ids_description,
      },
    },
    required: ['answerable', 'answer', 'source_ids'],
  },
};

const toAnswer = (input: unknown): AssistantAnswer | null => {
  const parsed = outputSchema.safeParse(input);
  return parsed.success
    ? {
        answerable: parsed.data.answerable,
        answer: parsed.data.answer.slice(0, CASE_ASSISTANT_LIMITS.answerMaxChars),
        sourceIds: parsed.data.source_ids,
      }
    : null;
};

export const createCaseAssistantModel =
  ({ client, model }: CaseAssistantModelOptions): CaseAssistantModel =>
  async (caseContext, question) => {
    const message = await client.messages.create(
      {
        model,
        max_tokens: CASE_ASSISTANT_LIMITS.maxTokens,
        system: prompt.instruction,
        tools: [answerTool],
        tool_choice: { type: 'tool', name: prompt.tool_name },
        messages: [{ role: 'user', content: JSON.stringify({ case_file: caseContext, question }) }],
      },
      { timeout: CASE_ASSISTANT_LIMITS.timeoutMs, maxRetries: CASE_ASSISTANT_LIMITS.maxRetries },
    );
    const call = message.content.find(
      (block) => block.type === 'tool_use' && block.name === prompt.tool_name,
    );
    return call?.type === 'tool_use' ? toAnswer(call.input) : null;
  };
