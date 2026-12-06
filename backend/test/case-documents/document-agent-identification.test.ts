import { describe, expect, it, vi } from 'vitest';
import cipFixture from './fixtures/cip-ficticio.json' with { type: 'json' };
import checklistsFile from '../../../config/document-checklists.json' with { type: 'json' };
import type { ExtractorDeps } from '../../src/handlers/document-extractor-handler';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { checkContract } from '../../src/schemas/contracts';
import { reviewCaseDocuments } from '../../src/services/case-file-agent/document-review';
import { loadReadyCaseDocumentTexts } from '../../src/services/report-worker/case-documents';
import { DOCUMENTS_PREFIX, memoryCaseDocuments, storedDocument } from './fixtures/api';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { CIP_LAND } from './fixtures/cip-land';
import {
  buildExtractor,
  DOCUMENT_ID,
  fixtureBytes,
  ORIGINAL_KEY,
  s3Body,
  s3Event,
} from './fixtures/extractor';

const identifyingPhrases = Object.values(checklistsFile.checklists).flatMap(
  (checklist) => checklist.identify_by,
);

const escaped = (phrase: string): string => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const withoutIdentifyingPhrases = (text: string): string =>
  identifyingPhrases.reduce(
    (current, phrase) => current.replace(new RegExp(escaped(phrase), 'gi'), 'antecedentes'),
    text,
  );

const cipInAnotherFormat = (): string =>
  withoutIdentifyingPhrases(
    [
      cipFixture.title,
      ...cipFixture.sections.flatMap((section) => [section.heading ?? '', ...section.lines]),
    ].join('\n'),
  );

const classifier = (result: Awaited<ReturnType<ExtractorDeps['classifyDocument']>>) =>
  vi.fn<ExtractorDeps['classifyDocument']>(async () => result);

const stored = (extractor: ReturnType<typeof buildExtractor>) =>
  extractor.documents.items.get(`${SETTLEMENT_ID}/${DOCUMENT_ID}`);

const run = (extractor: ReturnType<typeof buildExtractor>) =>
  extractor.handler(s3Event(s3Body(ORIGINAL_KEY)));

describe('agent identification of documents the code does not recognize', () => {
  it('reviews a CIP in another format with the checklist the agent chose', async () => {
    const extractor = buildExtractor({
      original: cipInAnotherFormat(),
      land: CIP_LAND,
      classifyDocument: classifier({
        checklistId: 'cip',
        reason: 'Informa las normas del predio.',
      }),
    });
    await run(extractor);
    const review = stored(extractor)?.review;
    expect(review).toMatchObject({
      checklist_id: 'cip',
      identified_by: 'agent',
      identification_note: 'Informa las normas del predio.',
      step_ids: ['confirm_residential_use', 'confirm_current_land_use'],
    });
    expect(review?.verdict).not.toBe('unidentified');
    expect(review?.items.find((item) => item.id === 'rol')).toMatchObject({
      expected: '2223-21',
      found: '2223-21',
      result: 'ok',
    });
    expect(checkContract('case-document', stored(extractor)).valid).toBe(true);
  });

  it('leaves a foreign document unidentified with the reason', async () => {
    const extractor = buildExtractor({
      original: 'Minuta de la reunión de coordinación del equipo.',
      classifyDocument: classifier({ checklistId: null, reason: 'Es una minuta interna.' }),
    });
    await run(extractor);
    expect(stored(extractor)?.review).toMatchObject({
      verdict: 'unidentified',
      step_ids: [],
      identified_by: 'agent',
      identification_note: 'Es una minuta interna.',
    });
    expect(stored(extractor)?.status).toBe('ready');
    expect(checkContract('case-document', stored(extractor)).valid).toBe(true);
  });

  it('never calls the model for a document the code recognized', async () => {
    const classifyDocument = classifier(null);
    const extractor = buildExtractor({
      contentType: 'application/pdf',
      original: fixtureBytes('cip-ficticio.pdf'),
      land: CIP_LAND,
      classifyDocument,
    });
    await run(extractor);
    expect(classifyDocument).not.toHaveBeenCalled();
    expect(stored(extractor)?.review?.identified_by).toBe('text');
  });

  it('keeps the document unidentified when the agent answer was discarded', async () => {
    const extractor = buildExtractor({ classifyDocument: classifier(null) });
    await run(extractor);
    expect(stored(extractor)?.review).toMatchObject({
      verdict: 'unidentified',
      identified_by: 'text',
      identification_note: null,
    });
  });

  it('keeps the document ready and unidentified when the model call fails', async () => {
    const extractor = buildExtractor({
      classifyDocument: vi.fn<ExtractorDeps['classifyDocument']>(async () => {
        throw new Error('timeout');
      }),
    });
    await run(extractor);
    expect(stored(extractor)?.status).toBe('ready');
    expect(stored(extractor)?.review?.verdict).toBe('unidentified');
    expect(extractor.logLines.some((line) => line.includes('document_classification_failed'))).toBe(
      true,
    );
  });

  it('logs neither the text nor the reason', async () => {
    const extractor = buildExtractor({
      original: 'Minuta reservada del equipo.',
      classifyDocument: classifier({ checklistId: null, reason: 'Razón privada.' }),
    });
    await run(extractor);
    const logs = extractor.logLines.join('\n');
    expect(logs).not.toContain('Minuta reservada');
    expect(logs).not.toContain('Razón privada');
  });
});

describe('agent identification in the case file agent input', () => {
  const settlementId = SETTLEMENT_ID;
  const agentReview = {
    checklist_id: 'cip',
    title: 'Certificado de informaciones previas',
    step_ids: ['confirm_residential_use'],
    verdict: 'meets_with_observations' as const,
    items: [],
    reviewed_at: '2026-12-06T12:30:00.000Z',
    identified_by: 'agent' as const,
    identification_note: 'Informa las normas del predio.',
  };

  it('passes the checklist the agent chose to the worker, and the code reviews with it', async () => {
    const documents = memoryCaseDocuments();
    await documents.create(storedDocument({ status: 'ready', review: agentReview }));
    const texts = await loadReadyCaseDocumentTexts(
      {
        documents,
        store: { getText: async () => cipInAnotherFormat() },
        documentsPrefix: DOCUMENTS_PREFIX,
      },
      settlementId,
    );
    expect(texts[0]?.agent_checklist_id).toBe('cip');
    const review = reviewCaseDocuments(texts, loadDocumentChecklists(), CIP_LAND);
    expect(review?.documents[0]?.checklist_id).toBe('cip');
  });

  it('identifies by text again when the code had recognized the document', async () => {
    const documents = memoryCaseDocuments();
    await documents.create(
      storedDocument({ status: 'ready', review: { ...agentReview, identified_by: 'text' } }),
    );
    const texts = await loadReadyCaseDocumentTexts(
      { documents, store: { getText: async () => 'Minuta.' }, documentsPrefix: DOCUMENTS_PREFIX },
      settlementId,
    );
    expect(texts[0]?.agent_checklist_id).toBeNull();
  });
});
