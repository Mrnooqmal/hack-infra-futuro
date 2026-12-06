import type { CaseDocument } from '@hif/contracts';
import { describe, expect, it, vi } from 'vitest';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import {
  contentTypeOf,
  countUnread,
  followAfterSuccess,
  isInProgress,
  localEntry,
  mergeDocuments,
  problemOf,
} from './documentModel';

const serverDoc = (overrides: Partial<CaseDocument> = {}): CaseDocument => ({
  document_id: 'doc-1',
  series_id: 'doc-1',
  version: 1,
  settlement_id: 'cnc2022-5109001',
  file_name: 'documento-ficticio.pdf',
  content_type: 'application/pdf',
  size_bytes: 1000,
  status: 'processing',
  source_id: 'uploaded_document:cnc2022-5109001-doc-1',
  created_at: '2026-12-06T09:00:00-03:00',
  updated_at: '2026-12-06T09:00:10-03:00',
  ...overrides,
});

const file = (name: string, size = 1000) => new File([new Uint8Array(size)], name);

describe('contentTypeOf', () => {
  it('maps the accepted extensions', () => {
    expect(contentTypeOf('oficio.PDF')).toBe('application/pdf');
    expect(contentTypeOf('nota.md')).toBe('text/markdown');
    expect(contentTypeOf('informe.docx')).toContain('wordprocessingml');
  });

  it('rejects formats outside the contract', () => {
    expect(contentTypeOf('antiguo.doc')).toBeNull();
    expect(contentTypeOf('foto.png')).toBeNull();
    expect(contentTypeOf('sin-extension')).toBeNull();
  });
});

describe('problemOf', () => {
  it('flags unsupported and oversized files', () => {
    expect(problemOf(file('foto.jpg'))).toBe('unsupported');
    expect(problemOf(file('grande.pdf', DOCUMENT_UPLOAD.maxSizeBytes + 1))).toBe('tooLarge');
    expect(problemOf(file('ok.txt'))).toBeNull();
  });
});

describe('mergeDocuments', () => {
  it('replaces the local entry with the server state and keeps its key', () => {
    const local = { ...localEntry(file('a.pdf'), null), documentId: 'doc-1' };
    const [merged] = mergeDocuments([local], [serverDoc({ status: 'ready' })], new Set());
    expect(merged?.key).toBe(local.key);
    expect(merged?.status).toBe('ready');
  });

  it('keeps a local upload failure over the server pending state', () => {
    const local = {
      ...localEntry(file('a.pdf'), null),
      documentId: 'doc-1',
      status: 'failed' as const,
      problem: 'uploadFailed' as const,
    };
    const [merged] = mergeDocuments([local], [serverDoc({ status: 'pending_upload' })], new Set());
    expect(merged?.problem).toBe('uploadFailed');
  });

  it('marks a pending upload from another session as incomplete', () => {
    const [merged] = mergeDocuments([], [serverDoc({ status: 'pending_upload' })], new Set());
    expect(merged?.status).toBe('failed');
    expect(merged?.problem).toBe('incomplete');
    expect(merged && isInProgress(merged)).toBe(false);
  });

  it('keeps uploads not yet listed and hides dismissed documents', () => {
    const uploading = localEntry(file('b.pdf'), null);
    const merged = mergeDocuments([uploading], [serverDoc()], new Set(['doc-1']));
    expect(merged).toEqual([uploading]);
  });

  it('shows the server error message when extraction failed', () => {
    const [merged] = mergeDocuments(
      [],
      [
        serverDoc({
          status: 'failed',
          error: { code: 'extraction_failed', message: 'Archivo dañado', trace_id: 't-1' },
        }),
      ],
      new Set(),
    );
    expect(merged?.serverMessage).toBe('Archivo dañado');
  });
});

describe('countUnread', () => {
  const ready = mergeDocuments([], [serverDoc({ status: 'ready' })], new Set());

  it('counts ready documents newer than the report', () => {
    expect(countUnread(ready, '2026-12-06T08:00:00-03:00')).toBe(1);
    expect(countUnread(ready, '2026-12-06T10:00:00-03:00')).toBe(0);
  });

  it('counts every ready document when there is no report', () => {
    expect(countUnread(ready, null)).toBe(1);
  });
});

describe('followAfterSuccess', () => {
  it('asks for the updated case file once the action went through', async () => {
    const follow = vi.fn();
    expect(await followAfterSuccess(async () => true, follow)).toBe(true);
    expect(follow).toHaveBeenCalledTimes(1);
  });

  it('does not ask for the case file when the action failed', async () => {
    const follow = vi.fn();
    expect(await followAfterSuccess(async () => false, follow)).toBe(false);
    expect(follow).not.toHaveBeenCalled();
  });
});
