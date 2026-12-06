import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadDocumentSources } from '../../src/config/legal-documents';
import {
  createCaseDocumentReader,
  createRoutedDocumentReader,
} from '../../src/integrations/documents/case-document-reader';
import { createDocumentReaderFrom } from '../../src/integrations/documents/document-reader';
import { createPublishedDocumentLoader } from '../../src/integrations/documents/published-documents';
import type { TextStore } from '../../src/repositories/text-store';
import type { CaseFileInput } from '../../src/services/case-file-agent/run-agent';
import { documentSlug as legalSlug } from '../../pipeline/src/services/readable-documents.ts';
import { createPublishedCaseDataSource } from '../../src/services/report-worker/case-data';
import {
  listReadyCaseDocuments,
  loadReadyCaseDocumentTexts,
} from '../../src/services/report-worker/case-documents';
import { processReportJob } from '../../src/services/report-worker/process-report-job';
import { SETTLEMENT_ID, fictionalCase } from '../reports/fixtures/case-data';
import {
  buildWorker,
  CONTEXT,
  finishedAgent,
  pendingJob,
  REPORT_ID,
} from '../reports/fixtures/worker';
import { DOCUMENTS_PREFIX, FILE_NAME, memoryCaseDocuments, storedDocument } from './fixtures/api';

const DOCUMENTS_DIR = resolve(import.meta.dirname, '../../../data/documents');
const PUBLISHED_PREFIX = 'data/';
const READY_ID = 'aaaa111122223333';
const CLEAN_TEXT = [
  'Certificado de informaciones previas',
  'El predio se encuentra en zona V7 y admite uso residencial.',
  'La densidad máxima es de 400 habitantes por hectárea.',
].join('\n');

const publishedStore: TextStore = {
  getText: async (key) => {
    const folder = `${PUBLISHED_PREFIX}documents/`;
    return key.startsWith(folder)
      ? readFileSync(resolve(DOCUMENTS_DIR, key.slice(folder.length)), 'utf-8')
      : null;
  },
};

const artifactsStore = (keys: Record<string, string>): TextStore & { reads: string[] } => {
  const reads: string[] = [];
  return {
    reads,
    getText: async (key) => {
      reads.push(key);
      return keys[key] ?? null;
    },
  };
};

const readySlug = `${SETTLEMENT_ID}-${READY_ID}`;
const cleanKey = `${DOCUMENTS_PREFIX}${SETTLEMENT_ID}/${READY_ID}/clean.txt`;

const seededDocuments = async () => {
  const documents = memoryCaseDocuments();
  await documents.create(
    storedDocument({ document_id: READY_ID, status: 'ready', extraction: 'text' }),
  );
  await documents.create(storedDocument({ document_id: 'bbbb', status: 'processing' }));
  await documents.create(storedDocument({ document_id: 'cccc', status: 'pending_upload' }));
  await documents.create(storedDocument({ document_id: 'dddd', status: 'failed' }));
  await documents.create(
    storedDocument({ document_id: 'eeee', status: 'ready', settlement_id: 'otro-campamento' }),
  );
  return documents;
};

const buildReader = async () => {
  const documents = await seededDocuments();
  const caseStore = artifactsStore({ [cleanKey]: CLEAN_TEXT });
  const legalSources = loadDocumentSources();
  const reader = createRoutedDocumentReader({
    general: createDocumentReaderFrom({
      loadText: createPublishedDocumentLoader({ store: publishedStore, prefix: PUBLISHED_PREFIX }),
      sources: legalSources,
    }),
    caseDocuments: createCaseDocumentReader({
      documents,
      store: caseStore,
      documentsPrefix: DOCUMENTS_PREFIX,
    }),
    generalSlugs: new Set(legalSources.map(legalSlug)),
  });
  return { reader, caseStore, documents };
};

describe('document reader of the worker', () => {
  it('reads a general document from the published data bucket', async () => {
    const { reader, caseStore } = await buildReader();
    const passages = await reader('ordenanza-prc-vina', 'densidad zona V7');
    expect(passages.length).toBeGreaterThan(0);
    expect(caseStore.reads).toEqual([]);
  });

  it('reads the clean text of a case document from the artifacts bucket', async () => {
    const { reader, caseStore } = await buildReader();
    const passages = await reader(readySlug, 'densidad habitantes hectárea');
    expect(caseStore.reads).toEqual([cleanKey]);
    expect(passages).toHaveLength(1);
    expect(passages[0]?.slug).toBe(readySlug);
    expect(passages[0]?.text).toContain('400 habitantes por hectárea');
    expect(passages[0]?.title).toBe('Documento del caso (PDF) subido el 2026-12-06');
    expect(JSON.stringify(passages)).not.toContain(FILE_NAME);
  });

  it.each([
    ['processing', 'bbbb'],
    ['pending upload', 'cccc'],
    ['failed', 'dddd'],
    ['missing', 'zzzz'],
  ])('refuses a case document that is %s', async (_state, documentId) => {
    const { reader } = await buildReader();
    await expect(reader(`${SETTLEMENT_ID}-${documentId}`, 'densidad')).rejects.toThrow(
      'No hay fuente',
    );
  });

  it('fails when a ready document has no clean text', async () => {
    const { documents } = await buildReader();
    const reader = createCaseDocumentReader({
      documents,
      store: artifactsStore({}),
      documentsPrefix: DOCUMENTS_PREFIX,
    });
    await expect(reader(readySlug, 'densidad')).rejects.toThrow('Clean text');
  });

  it('refuses a slug with path characters', async () => {
    const { reader } = await buildReader();
    await expect(reader('../secreto', 'densidad')).rejects.toThrow('Slug de documento inválido');
  });
});

describe('available documents of the case', () => {
  const sourceFor = async () => {
    const documents = await seededDocuments();
    return createPublishedCaseDataSource({
      published: {
        settlements: async () => [fictionalCase().settlement],
        lands: async () => [],
        evaluations: async () => [fictionalCase().evaluation],
        sources: async () => [],
      },
      listNorms: async () => [],
      documents: [{ slug: 'lguc', title: 'Ley General de Urbanismo y Construcciones' }],
      listCaseDocuments: (settlementId) => listReadyCaseDocuments(documents, settlementId),
      loadCaseDocumentTexts: (settlementId) =>
        loadReadyCaseDocumentTexts(
          {
            documents,
            store: artifactsStore({ [cleanKey]: CLEAN_TEXT }),
            documentsPrefix: DOCUMENTS_PREFIX,
          },
          settlementId,
        ),
    });
  };

  it('lists only the ready documents of the settlement', async () => {
    const documents = await seededDocuments();
    expect(await listReadyCaseDocuments(documents, SETTLEMENT_ID)).toEqual([
      { slug: readySlug, title: 'Documento del caso (PDF) subido el 2026-12-06' },
    ]);
  });

  it('puts the general documents first and the ready case documents after', async () => {
    const loaded = await (await sourceFor()).load(SETTLEMENT_ID, null);
    expect(loaded.documents.map((document) => document.slug)).toEqual(['lguc', readySlug]);
  });

  it('gives the agent general plus ready documents and never the file name', async () => {
    let received: CaseFileInput | null = null;
    const worker = buildWorker({
      caseData: await sourceFor(),
      runAgent: async (input, onChange) => {
        received = input;
        return finishedAgent('completed', null)(input, onChange);
      },
    });
    await worker.jobs.create(pendingJob({ land_id: null }));
    await processReportJob({ report_id: REPORT_ID }, CONTEXT, worker.deps);
    const input = received as CaseFileInput | null;
    expect(input?.available_documents.map((document) => document.slug)).toEqual([
      'lguc',
      readySlug,
    ]);
    expect(JSON.stringify(input)).not.toContain(FILE_NAME);
  });

  it('adds the checklists and identifies the ready case document', async () => {
    const loaded = await (await sourceFor()).load(SETTLEMENT_ID, null);
    expect(loaded.caseDocumentTexts.map((document) => document.slug)).toEqual([readySlug]);
    let received: CaseFileInput | null = null;
    const worker = buildWorker({
      caseData: await sourceFor(),
      runAgent: async (input, onChange) => {
        received = input;
        return finishedAgent('completed', null)(input, onChange);
      },
    });
    await worker.jobs.create(pendingJob({ land_id: null }));
    await processReportJob({ report_id: REPORT_ID }, CONTEXT, worker.deps);
    const context = (received as CaseFileInput | null)?.case_context as {
      case_documents?: { checklists: Record<string, unknown>; documents: unknown[] };
    };
    expect(Object.keys(context.case_documents?.checklists ?? {})).toContain('cip');
    expect(context.case_documents?.documents).toEqual([
      expect.objectContaining({
        slug: readySlug,
        checklist_id: 'cip',
        cross_checks: [
          expect.objectContaining({ field: 'document.issuer', result: 'not_declared' }),
          expect.objectContaining({ field: 'document.date', result: 'not_declared' }),
          expect.objectContaining({ field: 'document.number', result: 'not_declared' }),
        ],
      }),
    ]);
  });
});
