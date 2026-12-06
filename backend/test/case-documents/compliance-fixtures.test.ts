import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Land } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { loadDocumentChecklists } from '../../src/config/document-checklists';
import { CROSS_CHECK_RESULTS } from '../../src/constants/document-checklists';
import { CASE_DOCUMENT_CONTENT_TYPES } from '../../src/constants/case-documents';
import { extractDocument } from '../../src/services/case-documents/extract-document';
import { reviewCaseDocuments } from '../../src/services/case-file-agent/document-review';

const FIXTURES = resolve(import.meta.dirname, 'fixtures');
const MAX_BYTES = 5_000_000;
const WATERMARK = 'DOCUMENTO FICTICIO PARA DEMOSTRACIÓN';
const CHECKLISTS = loadDocumentChecklists();

const MIRAFLORES_LAND: Land = {
  id: '05109-2223-21',
  rol: '2223-21',
  commune: 'Viña del Mar',
  area_m2: 1567,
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
  const review = reviewCaseDocuments(
    [
      {
        slug: name,
        source_id: `uploaded_document:${name}`,
        title: name,
        text,
        retrieved_at: '2026-12-06T12:00:00.000Z',
      },
    ],
    CHECKLISTS,
    MIRAFLORES_LAND,
  );
  return { text, document: review?.documents[0] };
};

const mismatches = (checks: { result: string }[] = []) =>
  checks.filter((check) => check.result === CROSS_CHECK_RESULTS.mismatch);

describe('compliance demo documents for Miraflores (rol 2223-21)', () => {
  it.each([
    ['dominio-vigente-ficticio', 'dominio_vigente'],
    ['bienes-nacionales-ficticio', 'bienes_nacionales'],
  ])('%s is read as %s, matches the rol and has no mismatch', async (name, checklistId) => {
    const { text, document } = await reviewFixture(name);
    expect(text).toContain(WATERMARK);
    expect(text).toContain('Fisco de Chile');
    expect(document).toMatchObject({ checklist_id: checklistId, marked_fictional: true });
    expect(document?.cross_checks.find((check) => check.item_id === 'rol')).toMatchObject({
      result: CROSS_CHECK_RESULTS.match,
      declared: '2223-21',
    });
    expect(mismatches(document?.cross_checks)).toEqual([]);
  });

  it('reads the CIP of another rol as a CIP that does not match the land', async () => {
    const { text, document } = await reviewFixture('cip-otro-rol-ficticio');
    expect(text).toContain(WATERMARK);
    expect(document).toMatchObject({ checklist_id: 'cip', marked_fictional: true });
    expect(mismatches(document?.cross_checks)).toEqual([
      expect.objectContaining({ item_id: 'rol', declared: '2184-21', case_value: '2223-21' }),
    ]);
  });
});
