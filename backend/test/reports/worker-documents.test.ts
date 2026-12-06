import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NoSuchKey } from '@aws-sdk/client-s3';
import type { Source } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { loadDocumentSources } from '../../src/config/legal-documents';
import {
  createDocumentReader,
  createDocumentReaderFrom,
} from '../../src/integrations/documents/document-reader';
import { createPublishedDocumentLoader } from '../../src/integrations/documents/published-documents';
import { createS3TextStore, type TextStore } from '../../src/repositories/text-store';
import { processReportJob } from '../../src/services/report-worker/process-report-job';
import type { CaseFileInput } from '../../src/services/case-file-agent/run-agent';
import { fictionalCase, fixedCaseData } from './fixtures/case-data';
import { pendingJob, REPORT_ID } from './fixtures/worker';
import { buildWorker, finishedAgent } from './fixtures/worker';

const REPO = resolve(import.meta.dirname, '../../..');
const DOCUMENTS_DIR = resolve(REPO, 'data/documents');
const PUBLISHED_PREFIX = 'data/';
const REPORT_MESSAGE = { report_id: REPORT_ID };
const CONTEXT = { traceId: 'trace-prueba', deadlineMs: 60_000 };

const diskStore: TextStore = {
  getText: async (key) => {
    const prefix = `${PUBLISHED_PREFIX}documents/`;
    return key.startsWith(prefix)
      ? readFileSync(resolve(DOCUMENTS_DIR, key.slice(prefix.length)), 'utf-8')
      : null;
  },
};

describe('text store', () => {
  it('returns the text of the object', async () => {
    const store = createS3TextStore({
      client: { send: async () => ({ Body: { transformToString: async () => 'texto' } }) } as never,
      bucket: 'b',
    });
    expect(await store.getText('k')).toBe('texto');
  });

  it('returns null when the object does not exist', async () => {
    const store = createS3TextStore({
      client: {
        send: async () => {
          throw new NoSuchKey({ message: 'no existe', $metadata: {} });
        },
      } as never,
      bucket: 'b',
    });
    expect(await store.getText('k')).toBeNull();
  });

  it('propagates any other storage error', async () => {
    const store = createS3TextStore({
      client: {
        send: async () => {
          throw new Error('acceso denegado');
        },
      } as never,
      bucket: 'b',
    });
    await expect(store.getText('k')).rejects.toThrow('acceso denegado');
  });
});

describe('published document loader', () => {
  it('reads the document under the documents folder of the published prefix', async () => {
    const keys: string[] = [];
    const load = createPublishedDocumentLoader({
      store: {
        getText: async (key) => {
          keys.push(key);
          return 'contenido';
        },
      },
      prefix: PUBLISHED_PREFIX,
    });
    expect(await load('lguc')).toBe('contenido');
    expect(keys).toEqual(['data/documents/lguc.md']);
  });

  it('fails with the missing key when the document is not published', async () => {
    const load = createPublishedDocumentLoader({
      store: { getText: async () => null },
      prefix: PUBLISHED_PREFIX,
    });
    await expect(load('lguc')).rejects.toThrow('data/documents/lguc.md');
  });
});

describe('legal document sources', () => {
  const sources = loadDocumentSources();

  it('lists the four legal documents as uploaded_document sources', () => {
    expect(sources.map((source) => source.id).sort()).toEqual([
      'uploaded_document:dl-1939',
      'uploaded_document:lguc',
      'uploaded_document:oguc',
      'uploaded_document:ordenanza-prc-vina',
    ]);
    sources.forEach((source) => expect(source.type).toBe('uploaded_document'));
  });

  it('rejects a config without documents or with an empty slug', () => {
    expect(() => loadDocumentSources({ documents: [] })).toThrow();
    expect(() => loadDocumentSources({})).toThrow();
    expect(() =>
      loadDocumentSources({
        documents: [
          {
            slug: '',
            title: 't',
            reference: 'r',
            official_url: 'u',
            extract_url: 'e',
            data_date: null,
            retrieved_at: 'x',
          },
        ],
      }),
    ).toThrow();
  });
});

describe('document reader over published documents', () => {
  const sources: Source[] = loadDocumentSources();
  const fromStore = createDocumentReaderFrom({
    loadText: createPublishedDocumentLoader({ store: diskStore, prefix: PUBLISHED_PREFIX }),
    sources,
  });
  const fromDisk = createDocumentReader({ documentsDir: DOCUMENTS_DIR, sources });

  it('returns the same passages as the reader over the local folder', async () => {
    const query = 'densidad zona V7';
    const published = await fromStore('ordenanza-prc-vina', query);
    expect(published.length).toBeGreaterThan(0);
    expect(published).toEqual(await fromDisk('ordenanza-prc-vina', query));
  });

  it('rejects a slug that is not a legal document source', async () => {
    await expect(fromStore('otro-documento', 'densidad')).rejects.toThrow();
  });

  it('rejects a slug with path characters before reading anything', async () => {
    await expect(fromStore('../secreto', 'densidad')).rejects.toThrow('Slug de documento inválido');
  });
});

describe('available documents in the agent input', () => {
  it('passes the documents of the case data to the agent', async () => {
    const documents = [{ slug: 'lguc', title: 'Ley General de Urbanismo y Construcciones' }];
    let received: CaseFileInput | null = null;
    const worker = buildWorker({
      caseData: fixedCaseData(fictionalCase({ documents })),
      runAgent: async (input, onChange) => {
        received = input;
        return finishedAgent('completed', null)(input, onChange);
      },
    });
    await worker.jobs.create(pendingJob());
    await processReportJob(REPORT_MESSAGE, CONTEXT, worker.deps);
    expect((received as CaseFileInput | null)?.available_documents).toEqual(documents);
  });
});
