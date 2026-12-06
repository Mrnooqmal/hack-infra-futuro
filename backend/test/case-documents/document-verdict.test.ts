import { describe, expect, it, vi } from 'vitest';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import checklistsFile from '../../../config/document-checklists.json' with { type: 'json' };
import { checkContract } from '../../src/schemas/contracts';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { apiEvent } from '../reports/fixtures/events';
import { buildDocumentsApi, FILE_NAME, parsed } from './fixtures/api';
import { CIP_LAND } from './fixtures/cip-land';
import {
  buildExtractor,
  CLEAN_KEY,
  DOCUMENT_ID,
  fixtureBytes,
  NOW,
  ORIGINAL_KEY,
  s3Body,
  s3Event,
} from './fixtures/extractor';

const PDF = 'application/pdf';
const AUTOMATED_ITEMS = ['emisor_fecha_numero', 'rol', 'zona_prc'];
const PERSON_ITEMS = ['subdivision_minima', 'utilidad_publica', 'riesgo'];

const checklistWith = (ids: string[]) => {
  const cip = checklistsFile.checklists.cip;
  return loadDocumentChecklists({
    checklists: {
      cip: { ...cip, items: cip.items.filter((item) => ids.includes(item.id)) },
    },
  });
};

const automatedChecklists = () => checklistWith(AUTOMATED_ITEMS);

const stored = (extractor: ReturnType<typeof buildExtractor>) =>
  extractor.documents.items.get(`${SETTLEMENT_ID}/${DOCUMENT_ID}`);

const run = (extractor: ReturnType<typeof buildExtractor>, receives = 1) =>
  extractor.handler(s3Event(s3Body(ORIGINAL_KEY), receives));

const cipExtractor = (options: Parameters<typeof buildExtractor>[0] = {}) =>
  buildExtractor({
    contentType: PDF,
    original: fixtureBytes('cip-ficticio.pdf'),
    land: CIP_LAND,
    ...options,
  });

describe('document verdict at the end of the extraction', () => {
  it('meets when every item of the checklist is ok against the matching land', async () => {
    const extractor = cipExtractor({ checklists: automatedChecklists() });
    await run(extractor);
    const review = stored(extractor)?.review;
    expect(stored(extractor)?.status).toBe('ready');
    expect(review).toMatchObject({
      checklist_id: 'cip',
      verdict: 'meets',
      step_ids: ['confirm_residential_use', 'confirm_current_land_use'],
      reviewed_at: NOW.toISOString(),
    });
    expect(review?.items.map((item) => item.result)).toEqual(['ok', 'ok', 'ok']);
    expect(review?.items.find((item) => item.id === 'rol')).toMatchObject({
      expected: '2223-21',
      found: '2223-21',
    });
  });

  it('meets when the items without a cross-check are left for a person', async () => {
    const extractor = cipExtractor({
      checklists: checklistWith([...AUTOMATED_ITEMS, ...PERSON_ITEMS]),
    });
    await run(extractor);
    const review = stored(extractor)?.review;
    expect(review?.verdict).toBe('meets');
    const person = review?.items.filter((item) => item.check === 'person') ?? [];
    expect(person.map((item) => item.id).sort()).toEqual([...PERSON_ITEMS].sort());
    expect(person.every((item) => item.result === 'not_checked')).toBe(true);
    expect(
      review?.items.filter((item) => item.check === 'code').map((item) => item.result),
    ).toEqual(['ok', 'ok', 'ok']);
  });

  it('meets on the full checklist when every code check is ok and leaves the rest to a person', async () => {
    const extractor = cipExtractor();
    await run(extractor);
    const review = stored(extractor)?.review;
    expect(review?.verdict).toBe('meets');
    expect(review?.items).toHaveLength(10);
    expect(review?.items.some((item) => item.result === 'mismatch')).toBe(false);
    expect(
      review?.items.filter((item) => item.check === 'code').every((item) => item.result === 'ok'),
    ).toBe(true);
    expect(review?.items.find((item) => item.id === 'subdivision_minima')).toMatchObject({
      check: 'person',
      result: 'not_checked',
    });
  });

  it('meets with observations when a code check has no value in the document', async () => {
    const extractor = cipExtractor({
      land: {
        ...CIP_LAND,
        prc_zone: CIP_LAND.prc_zone ? { ...CIP_LAND.prc_zone, max_density_hab_ha: null } : null,
      },
    });
    await run(extractor);
    const review = stored(extractor)?.review;
    expect(review?.verdict).toBe('meets_with_observations');
    expect(review?.items.find((item) => item.id === 'densidad')).toMatchObject({
      check: 'code',
      result: 'not_checked',
    });
  });

  it('does not meet when the document rol is not the land rol', async () => {
    const extractor = cipExtractor({ land: { ...CIP_LAND, rol: '9999-1' } });
    await run(extractor);
    const review = stored(extractor)?.review;
    expect(review?.verdict).toBe('does_not_meet');
    expect(review?.items.find((item) => item.id === 'rol')).toMatchObject({
      result: 'mismatch',
      expected: '9999-1',
      found: '2223-21',
    });
  });

  it('marks the items that need the land as not checked when the case has no land', async () => {
    const extractor = cipExtractor({ land: null });
    await run(extractor);
    const review = stored(extractor)?.review;
    expect(review?.verdict).toBe('meets_with_observations');
    expect(review?.items.find((item) => item.id === 'rol')?.result).toBe('not_checked');
  });

  it('is unidentified when the text matches no checklist', async () => {
    const extractor = buildExtractor({ original: 'Acta de una reunión de vecinos.' });
    await run(extractor);
    expect(stored(extractor)?.review).toMatchObject({
      checklist_id: null,
      verdict: 'unidentified',
      items: [],
      step_ids: [],
    });
    expect(stored(extractor)?.status).toBe('ready');
  });

  it('produces a review valid against the contract', async () => {
    const extractor = cipExtractor();
    await run(extractor);
    expect(checkContract('case-document', stored(extractor)).valid).toBe(true);
  });
});

describe('document verdict failures', () => {
  it('leaves the document ready without review when the land cannot be loaded', async () => {
    const extractor = cipExtractor({
      loadLand: async () => {
        throw new TypeError(`fallo con ${FILE_NAME}`);
      },
    });
    expect(await run(extractor)).toEqual({ batchItemFailures: [] });
    expect(stored(extractor)?.status).toBe('ready');
    expect(stored(extractor)?.review).toBeUndefined();
    expect(extractor.objects.files.has(CLEAN_KEY)).toBe(true);
    const failure = extractor.logLines.find((line) => line.includes('document_review_failed'));
    expect(failure).toContain('TypeError');
    expect(failure).not.toContain(FILE_NAME);
  });

  it('does not repeat the verdict when the message arrives again', async () => {
    const loadLand = vi.fn(async () => CIP_LAND);
    const extractor = cipExtractor({ loadLand });
    await run(extractor);
    const first = stored(extractor)?.review;
    await run(extractor, 2);
    expect(loadLand).toHaveBeenCalledTimes(1);
    expect(stored(extractor)?.review).toEqual(first);
  });
});

describe('document verdict privacy', () => {
  it('logs neither the text nor the file name', async () => {
    const extractor = cipExtractor();
    await run(extractor);
    const logs = extractor.logLines.join('\n');
    expect(logs).toContain('document_extracted');
    expect(logs).not.toContain(FILE_NAME);
    expect(logs).not.toContain('FICTICIO');
    expect(logs).not.toContain('2223-21');
  });

  it('does not call the model for a text PDF', async () => {
    const extractor = cipExtractor();
    await run(extractor);
    expect(extractor.readScannedPdf).not.toHaveBeenCalled();
  });
});

describe('GET /documents with the verdict', () => {
  it('returns the review of each document', async () => {
    const extractor = cipExtractor();
    await run(extractor);
    const api = buildDocumentsApi();
    const document = stored(extractor);
    expect(document).toBeDefined();
    if (document) {
      await api.documents.create({ ...document, status: 'processing' });
      await api.documents.complete(SETTLEMENT_ID, document.document_id, {
        extraction: 'text',
        pages: 2,
        review: document.review ?? undefined,
        updatedAt: NOW.toISOString(),
      });
    }
    const { body } = parsed(
      await api.handler(
        apiEvent({
          routeKey: 'GET /api/case-files/{settlementId}/documents',
          pathParameters: { settlementId: SETTLEMENT_ID },
        }),
      ),
    );
    expect(checkContract('case-document-list', body).valid).toBe(true);
    expect(JSON.stringify(body)).toContain('"verdict":"meets"');
  });
});

describe('review items without a norm', () => {
  it('store null instead of undefined so DynamoDB accepts them', async () => {
    const { buildDocumentReview } =
      await import('../../src/services/case-documents/build-document-review');
    const { loadDocumentChecklists } = await import('../../src/config/document-checklists');
    const review = buildDocumentReview({
      document: {
        slug: 'dominio',
        source_id: 'uploaded_document:dominio',
        title: 'dominio',
        text: 'CERTIFICADO DE DOMINIO VIGENTE',
        retrieved_at: '2026-12-06T12:00:00.000Z',
      },
      checklists: loadDocumentChecklists(),
      land: null,
      reviewedAt: '2026-12-06T12:00:00.000Z',
    });
    expect(review.checklist_id).toBe('dominio_vigente');
    expect(review.items.every((item) => item.source_id !== undefined)).toBe(true);
  });
});
