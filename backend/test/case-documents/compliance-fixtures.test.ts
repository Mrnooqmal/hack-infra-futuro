import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Land } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { CROSS_CHECK_FIELDS } from '../../src/constants/document-checklists';
import { CASE_DOCUMENT_CONTENT_TYPES } from '../../src/constants/case-documents';
import { ITEM_RESULTS, VERDICTS } from '../../src/constants/document-review';
import { buildDocumentReview } from '../../src/services/case-documents/build-document-review';
import { extractDocument } from '../../src/services/case-documents/extract-document';

const FIXTURES = resolve(import.meta.dirname, 'fixtures');
const MAX_BYTES = 5_000_000;
const WATERMARK = 'DOCUMENTO FICTICIO PARA DEMOSTRACIÓN';
const REVIEWED_AT = '2026-12-06T12:00:00.000Z';
const CHECKLISTS = loadDocumentChecklists();

const MIRAFLORES_LAND: Land = {
  id: '05109-2223-21',
  rol: '2223-21',
  commune: 'Viña del Mar',
  area_m2: 1567.4043725064878,
  vacant: { value: true, source_id: 'sii_mapas:05109-2223-21' },
  prc_zone: {
    code: 'V7',
    residential_allowed: true,
    max_density_hab_ha: 1734,
    source_id: 'prc:05109:V7',
  },
  risks: [],
  services: {},
  legal_evidence: [],
  source_ids: ['bienes_nacionales:05109-2223-21'],
};

const extractFixture = async (name: string): Promise<string> => {
  const bytes = new Uint8Array(readFileSync(resolve(FIXTURES, `${name}.pdf`)));
  const { text } = await extractDocument(
    { bytes, contentType: CASE_DOCUMENT_CONTENT_TYPES.pdf },
    { maxBytes: MAX_BYTES, readScannedPdf: async () => '' },
  );
  return text;
};

const reviewFixture = async (name: string) => {
  const text = await extractFixture(name);
  const review = buildDocumentReview({
    document: {
      slug: name,
      source_id: `uploaded_document:${name}`,
      title: name,
      text,
      retrieved_at: REVIEWED_AT,
    },
    checklists: CHECKLISTS,
    land: MIRAFLORES_LAND,
    reviewedAt: REVIEWED_AT,
  });
  return { text, review };
};

const crossCheckedItemIds = (checklistId: string): string[] =>
  (CHECKLISTS[checklistId]?.items ?? [])
    .filter((item) => item.cross_check && item.cross_check !== CROSS_CHECK_FIELDS.risks)
    .map((item) => item.id);

describe('compliance demo documents for Miraflores (rol 2223-21)', () => {
  it.each([
    ['cip-ficticio', 'cip'],
    ['dominio-vigente-ficticio', 'dominio_vigente'],
    ['bienes-nacionales-ficticio', 'bienes_nacionales'],
  ])('%s is read as %s and every cross-checked item is ok', async (name, checklistId) => {
    const { text, review } = await reviewFixture(name);
    expect(text).toContain(WATERMARK);
    expect(review.checklist_id).toBe(checklistId);
    const crossChecked = review.items.filter((item) =>
      crossCheckedItemIds(checklistId).includes(item.id),
    );
    expect(crossChecked.map((item) => item.id)).toEqual(crossCheckedItemIds(checklistId));
    expect(crossChecked.filter((item) => item.result !== ITEM_RESULTS.ok)).toEqual([]);
    expect(review.verdict).not.toBe(VERDICTS.doesNotMeet);
  });

  it('keeps the fiscal owner written in the title and Bienes Nacionales documents', async () => {
    expect(await extractFixture('dominio-vigente-ficticio')).toContain('Fisco de Chile');
    expect(await extractFixture('bienes-nacionales-ficticio')).toContain('Fisco de Chile');
  });

  it('gives does_not_meet to the CIP of another rol only for its rol', async () => {
    const { text, review } = await reviewFixture('cip-otro-rol-ficticio');
    expect(text).toContain(WATERMARK);
    expect(review).toMatchObject({ checklist_id: 'cip', verdict: VERDICTS.doesNotMeet });
    expect(
      review.items.filter((item) => item.result === ITEM_RESULTS.mismatch).map((item) => item.id),
    ).toEqual(['rol']);
  });
});
