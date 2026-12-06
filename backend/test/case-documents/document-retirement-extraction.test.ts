import { describe, expect, it } from 'vitest';
import { SETTLEMENT_ID } from '../reports/fixtures/case-data';
import { storedDocument } from './fixtures/api';
import {
  buildExtractor,
  CLEAN_KEY,
  DOCUMENT_ID,
  MAX_RECEIVES,
  NOW,
  ORIGINAL_KEY,
  s3Body,
  s3Event,
} from './fixtures/extractor';

const PREVIOUS_ID = 'documentoprevio01';

const keyOf = (documentId: string) => `${SETTLEMENT_ID}/${documentId}`;

const replacing = (options: Parameters<typeof buildExtractor>[0] = {}) => {
  const extractor = buildExtractor(options);
  void extractor.documents.create(storedDocument({ document_id: PREVIOUS_ID, status: 'ready' }));
  const current = extractor.documents.items.get(keyOf(DOCUMENT_ID));
  if (!current) {
    throw new Error('seed missing');
  }
  extractor.documents.items.set(keyOf(DOCUMENT_ID), {
    ...current,
    series_id: PREVIOUS_ID,
    version: 2,
    replaces_document_id: PREVIOUS_ID,
  });
  return extractor;
};

const run = (extractor: ReturnType<typeof buildExtractor>, receives = 1) =>
  extractor.handler(s3Event(s3Body(ORIGINAL_KEY), receives));

const previous = (extractor: ReturnType<typeof buildExtractor>) =>
  extractor.documents.items.get(keyOf(PREVIOUS_ID));

describe('extraction of retired and replacing documents', () => {
  it('skips a retired document without reading its file and still refreshes the report', async () => {
    const extractor = buildExtractor();
    const stored = extractor.documents.items.get(keyOf(DOCUMENT_ID));
    extractor.documents.items.set(keyOf(DOCUMENT_ID), {
      ...(stored ?? storedDocument()),
      retired_at: NOW.toISOString(),
      retired_reason: 'removed',
    });
    await run(extractor);
    expect(extractor.objects.readBytes).not.toHaveBeenCalled();
    expect(extractor.objects.files.has(CLEAN_KEY)).toBe(false);
    expect(extractor.documents.items.get(keyOf(DOCUMENT_ID))?.status).toBe('pending_upload');
    expect(extractor.updateReport).toHaveBeenCalledOnce();
  });

  it('retires the previous version as replaced when the new one is ready', async () => {
    const extractor = replacing();
    await run(extractor);
    expect(extractor.documents.items.get(keyOf(DOCUMENT_ID))?.status).toBe('ready');
    expect(previous(extractor)).toMatchObject({
      retired_at: NOW.toISOString(),
      retired_reason: 'replaced',
      replaced_by: DOCUMENT_ID,
    });
    expect(extractor.updateReport).toHaveBeenCalledOnce();
  });

  it('accepts a previous version that was already retired', async () => {
    const extractor = replacing();
    const earlier = '2026-12-06T12:00:00.000Z';
    const stored = previous(extractor);
    extractor.documents.items.set(keyOf(PREVIOUS_ID), {
      ...(stored ?? storedDocument()),
      retired_at: earlier,
      retired_reason: 'removed',
    });
    expect(await run(extractor)).toEqual({ batchItemFailures: [] });
    expect(previous(extractor)).toMatchObject({ retired_at: earlier, retired_reason: 'removed' });
  });

  it('reconciles on a retry when the new version is ready but the previous is still current', async () => {
    const extractor = replacing({ status: 'ready' });
    expect(previous(extractor)?.retired_at).toBeUndefined();
    await run(extractor);
    expect(previous(extractor)).toMatchObject({
      retired_reason: 'replaced',
      replaced_by: DOCUMENT_ID,
    });
    expect(extractor.objects.readBytes).not.toHaveBeenCalled();
  });

  it('keeps the previous version current when the new one fails', async () => {
    const extractor = replacing({ original: new Uint8Array(), contentType: 'application/pdf' });
    await run(extractor, MAX_RECEIVES);
    expect(extractor.documents.items.get(keyOf(DOCUMENT_ID))?.status).toBe('failed');
    expect(previous(extractor)?.retired_at).toBeUndefined();
  });

  it('does not retire anything for a first version', async () => {
    const extractor = buildExtractor();
    void extractor.documents.create(storedDocument({ document_id: PREVIOUS_ID, status: 'ready' }));
    await run(extractor);
    expect(previous(extractor)?.retired_at).toBeUndefined();
  });
});
