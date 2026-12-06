import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CaseDocument } from '@hif/contracts';
import type { SQSEvent } from 'aws-lambda';
import type { Land } from '@hif/contracts';
import { vi } from 'vitest';
import {
  createDocumentExtractorHandler,
  type ExtractorDeps,
} from '../../../src/handlers/document-extractor-handler';
import { loadDocumentChecklists } from '../../../src/config/document-checklists';
import { createLogger } from '../../../src/logging/logger';
import {
  cleanTextObjectKey,
  originalObjectKey,
} from '../../../src/repositories/case-document-keys';
import type { DocumentObjectStore } from '../../../src/repositories/document-object-store';
import { SETTLEMENT_ID } from '../../reports/fixtures/case-data';
import { BUCKET, DOCUMENTS_PREFIX, memoryCaseDocuments, storedDocument } from './api';

export const DOCUMENT_ID = 'a1b2c3d4e5f60718';
export const MAX_RECEIVES = 3;
export const EXTRACTOR_MAX_BYTES = 5_000_000;
export const ORIGINAL_KEY = originalObjectKey(DOCUMENTS_PREFIX, SETTLEMENT_ID, DOCUMENT_ID);
export const CLEAN_KEY = cleanTextObjectKey(DOCUMENTS_PREFIX, SETTLEMENT_ID, DOCUMENT_ID);
export const NOW = new Date('2026-12-06T12:30:00.000Z');

export const fixtureBytes = (name: string): Uint8Array =>
  new Uint8Array(readFileSync(resolve(import.meta.dirname, name)));

export const s3Body = (key: string, bucket = BUCKET, eventName = 'ObjectCreated:Put'): string =>
  JSON.stringify({ Records: [{ eventName, s3: { bucket: { name: bucket }, object: { key } } }] });

export const s3Event = (body: string, receives = 1): SQSEvent =>
  ({
    Records: [
      {
        messageId: 'mensaje-0',
        body,
        attributes: { ApproximateReceiveCount: String(receives) },
      },
    ],
  }) as unknown as SQSEvent;

export interface MemoryObjects extends DocumentObjectStore {
  files: Map<string, Uint8Array | string>;
  readBytes: ReturnType<typeof vi.fn<DocumentObjectStore['readBytes']>>;
}

export const memoryObjects = (): MemoryObjects => {
  const files = new Map<string, Uint8Array | string>();
  return {
    files,
    sizeOf: async (key) => {
      const file = files.get(key);
      return file === undefined ? null : Buffer.byteLength(file as string);
    },
    readBytes: vi.fn(async (key) => new Uint8Array(files.get(key) as Uint8Array)),
    writeText: async (key, text) => {
      files.set(key, text);
    },
  };
};

export interface ExtractorOptions {
  contentType?: CaseDocument['content_type'];
  original?: Uint8Array | string;
  status?: 'pending_upload' | 'processing' | 'ready' | 'failed';
  readScannedPdf?: ExtractorDeps['readScannedPdf'];
  classifyDocument?: ExtractorDeps['classifyDocument'];
  maxBytes?: number;
  seedDocument?: boolean;
  land?: Land | null;
  loadLand?: ExtractorDeps['loadLand'];
  checklists?: ExtractorDeps['checklists'];
  updateReport?: ExtractorDeps['updateReport'];
}

export const buildExtractor = (options: ExtractorOptions = {}) => {
  const documents = memoryCaseDocuments();
  const objects = memoryObjects();
  const logLines: string[] = [];
  const logger = createLogger({}, (line) => logLines.push(line));
  if (options.seedDocument !== false) {
    void documents.create(
      storedDocument({
        content_type: options.contentType ?? 'text/plain',
        status: options.status ?? 'pending_upload',
      }),
    );
  }
  const original = options.original ?? 'Texto de prueba del documento.';
  objects.files.set(
    ORIGINAL_KEY,
    typeof original === 'string' ? new TextEncoder().encode(original) : original,
  );
  const readScannedPdf = options.readScannedPdf ?? vi.fn(async () => '');
  const classifyDocument =
    options.classifyDocument ?? vi.fn<ExtractorDeps['classifyDocument']>(async () => null);
  const updateReport =
    options.updateReport ??
    vi.fn<ExtractorDeps['updateReport']>(async () => ({ outcome: 'no_report' }));
  const deps: ExtractorDeps = {
    documents,
    objects,
    readScannedPdf,
    classifyDocument,
    checklists: options.checklists ?? loadDocumentChecklists(),
    loadLand: options.loadLand ?? (async () => options.land ?? null),
    updateReport,
    documentsPrefix: DOCUMENTS_PREFIX,
    maxBytes: options.maxBytes ?? EXTRACTOR_MAX_BYTES,
    maxReceives: MAX_RECEIVES,
    now: () => NOW,
  };
  const handler = createDocumentExtractorHandler(deps, logger, {
    bucket: BUCKET,
    documentsPrefix: DOCUMENTS_PREFIX,
  });
  return {
    handler,
    documents,
    objects,
    deps,
    logLines,
    readScannedPdf,
    classifyDocument,
    updateReport,
  };
};
