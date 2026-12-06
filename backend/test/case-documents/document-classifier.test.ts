import { describe, expect, it, vi } from 'vitest';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { DOCUMENT_CLASSIFICATION } from '../../src/constants/case-documents';
import { createDocumentClassifier } from '../../src/integrations/anthropic/document-classifier';

const checklists = loadDocumentChecklists();

const fakeClient = (input: unknown) => {
  const create = vi.fn(async () => ({
    content: [{ type: 'tool_use', id: 'llamada-0', name: 'classify_document', input }],
  }));
  return { client: { messages: { create } } as never, create };
};

const classify = (input: unknown, text = 'Texto del documento.') => {
  const fake = fakeClient(input);
  const classifier = createDocumentClassifier({
    client: fake.client,
    model: 'modelo-de-prueba',
    checklists,
  });
  return { result: classifier(text), create: fake.create };
};

describe('document classifier', () => {
  it('returns a checklist of the catalog with its reason', async () => {
    const { result } = classify({ checklist_id: 'cip', reason: 'Informa normas urbanísticas.' });
    expect(await result).toEqual({ checklistId: 'cip', reason: 'Informa normas urbanísticas.' });
  });

  it('returns no checklist with the reason when the document fits none', async () => {
    const { result } = classify({ checklist_id: 'none', reason: 'Parece una minuta interna.' });
    expect(await result).toEqual({ checklistId: null, reason: 'Parece una minuta interna.' });
  });

  it('discards an id outside the catalog', async () => {
    const { result } = classify({ checklist_id: 'contrato_arriendo', reason: 'Es un contrato.' });
    expect(await result).toBeNull();
  });

  it('discards an answer that breaks the expected shape', async () => {
    const { result } = classify({ checklist_id: 'cip' });
    expect(await result).toBeNull();
  });

  it('forces the classification tool and sends only a bounded excerpt with the catalog', async () => {
    const long = 'a'.repeat(DOCUMENT_CLASSIFICATION.excerptChars * 2);
    const { result, create } = classify({ checklist_id: 'none', reason: 'Sin tipo.' }, long);
    await result;
    const [request] = create.mock.calls[0] as unknown as [Record<string, unknown>];
    expect(request.tool_choice).toEqual({ type: 'tool', name: 'classify_document' });
    const content = JSON.parse(
      (request.messages as Array<{ content: string }>)[0]?.content ?? '{}',
    ) as { catalog: Array<{ id: string }>; document_excerpt: string };
    expect(content.document_excerpt).toHaveLength(DOCUMENT_CLASSIFICATION.excerptChars);
    expect(content.catalog.map((entry) => entry.id)).toEqual(Object.keys(checklists));
  });
});
