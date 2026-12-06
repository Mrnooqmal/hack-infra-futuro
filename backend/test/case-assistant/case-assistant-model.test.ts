import { describe, expect, it, vi } from 'vitest';
import { CASE_ASSISTANT_LIMITS } from '../../src/constants/case-assistant';
import { createCaseAssistantModel } from '../../src/integrations/anthropic/case-assistant';

const modelReturning = (input: unknown) => {
  const create = vi.fn(async () => ({
    content: [{ type: 'tool_use', id: 'llamada-0', name: 'answer_question', input }],
  }));
  const model = createCaseAssistantModel({
    client: { messages: { create } } as never,
    model: 'modelo-de-prueba',
  });
  return { model, create };
};

describe('case assistant model', () => {
  it('reads the structured answer from the forced tool', async () => {
    const { model, create } = modelReturning({
      answerable: true,
      answer: 'Falta el CIP.',
      source_ids: ['fuente-1'],
    });
    expect(await model({ steps: [] }, '¿Qué me falta?')).toEqual({
      answerable: true,
      answer: 'Falta el CIP.',
      sourceIds: ['fuente-1'],
    });
    const [request, options] = create.mock.calls[0] as unknown as [
      Record<string, unknown>,
      Record<string, unknown>,
    ];
    expect(request.tool_choice).toEqual({ type: 'tool', name: 'answer_question' });
    expect(options).toEqual({
      timeout: CASE_ASSISTANT_LIMITS.timeoutMs,
      maxRetries: CASE_ASSISTANT_LIMITS.maxRetries,
    });
  });

  it('discards an answer with the wrong shape', async () => {
    const { model } = modelReturning({ answer: 'Sin bandera.' });
    expect(await model({}, '¿Qué me falta?')).toBeNull();
  });

  it('cuts an answer over the limit', async () => {
    const { model } = modelReturning({
      answerable: true,
      answer: 'a'.repeat(CASE_ASSISTANT_LIMITS.answerMaxChars + 50),
      source_ids: [],
    });
    expect((await model({}, 'x'))?.answer).toHaveLength(CASE_ASSISTANT_LIMITS.answerMaxChars);
  });
});
