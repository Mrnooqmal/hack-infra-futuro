import { describe, expect, it, vi } from 'vitest';
import type { DocumentPassage } from '../../src/services/case-file-agent/legal-research-port';
import type { LegalResearchPort } from '../../src/services/case-file-agent/legal-research-port';
import type { CaseFileInput } from '../../src/services/case-file-agent/run-agent';
import { restrictToAvailableDocuments } from '../../src/services/report-worker/agent-runner';

const OWN_SLUG = 'cnc2022-510930-0123456789abcdef';
const OTHER_SLUG = 'cnc2022-510994-fedcba9876543210';

const passage: DocumentPassage = {
  slug: OWN_SLUG,
  title: 'Documento del caso',
  location: null,
  text: 'texto',
};

const inputWith = (slugs: string[]): CaseFileInput =>
  ({
    available_documents: slugs.map((slug) => ({ slug, title: 'Documento' })),
  }) as CaseFileInput;

const portWith = (readDocument?: LegalResearchPort['readDocument']): LegalResearchPort =>
  ({ readDocument }) as LegalResearchPort;

describe('restrictToAvailableDocuments', () => {
  it('reads a document offered to the run', async () => {
    const readDocument = vi.fn(async () => [passage]);
    const port = restrictToAvailableDocuments(portWith(readDocument), inputWith([OWN_SLUG]));
    expect(await port.readDocument?.(OWN_SLUG, 'densidad')).toEqual([passage]);
    expect(readDocument).toHaveBeenCalledWith(OWN_SLUG, 'densidad');
  });

  it('rejects a document that belongs to another settlement without reading it', async () => {
    const readDocument = vi.fn(async () => [passage]);
    const port = restrictToAvailableDocuments(portWith(readDocument), inputWith([OWN_SLUG]));
    await expect(port.readDocument?.(OTHER_SLUG, 'densidad')).rejects.toThrow(OTHER_SLUG);
    expect(readDocument).not.toHaveBeenCalled();
  });

  it('keeps a port without a document reader unchanged', () => {
    const base = portWith();
    expect(restrictToAvailableDocuments(base, inputWith([OWN_SLUG]))).toBe(base);
  });
});
