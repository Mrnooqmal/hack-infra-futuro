import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Context, SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { loadCaseDocumentsReaderConfig } from '../config/case-documents-reader';
import { loadDocumentChecklists } from '../config/document-checklists';
import { loadDocumentSources } from '../config/legal-documents';
import { loadReportWorkerConfig } from '../config/report-worker';
import { MAX_RESULTS_PER_SEARCH } from '../constants/case-file-agent';
import { LOG_COMPONENTS } from '../constants/logging';
import { WORKER_DEADLINE_MARGIN_MS } from '../constants/reports';
import { createAnthropicClient, readSecretParameter } from '../integrations/anthropic/client';
import { createCromaQuery } from '../integrations/croma-http/croma-query';
import { listCachedNorms } from '../integrations/croma/ley-chile-cache';
import { createCromaLegalResearch } from '../integrations/croma/legal-research';
import {
  createCaseDocumentReader,
  createRoutedDocumentReader,
} from '../integrations/documents/case-document-reader';
import { createDocumentReaderFrom } from '../integrations/documents/document-reader';
import { createPublishedDocumentLoader } from '../integrations/documents/published-documents';
import { createLogger } from '../logging/logger';
import { procedureTemplates } from '../../pipeline/src/sources/procedure-templates.ts';
import { reviewedDocuments } from '../services/report-updates/document-verdicts';
import { refreshStoredReport } from '../services/report-updates/update-report-from-documents';
import { createS3VersionedObjectStore } from '../repositories/versioned-object-store';
import { createCaseDocumentsRepository } from '../repositories/case-documents-repository';
import { createS3ObjectStore } from '../repositories/object-store';
import { createPublishedData } from '../repositories/published-data-repository';
import { createS3TextStore } from '../repositories/text-store';
import { createStepConfirmationsRepository } from '../repositories/step-confirmations-repository';
import { createReportArtifactsRepository } from '../repositories/report-artifacts-repository';
import { createReportJobsRepository } from '../repositories/report-jobs-repository';
import { createAgentRunner } from '../services/report-worker/agent-runner';
import { documentSlug } from '../../pipeline/src/services/readable-documents.ts';
import { createPublishedCaseDataSource } from '../services/report-worker/case-data';
import {
  listReadyCaseDocuments,
  loadReadyCaseDocumentTexts,
} from '../services/report-worker/case-documents';
import { lazy } from '../services/report-worker/lazy';
import { procedureRouteCatalog } from '../services/report-worker/route-catalog';
import { createReportWorkerHandler } from './report-worker-handler';

const settings = loadReportWorkerConfig();
const caseDocumentsSettings = loadCaseDocumentsReaderConfig();
const s3 = new S3Client({});
const caseDocuments = createCaseDocumentsRepository({
  client: DynamoDBDocumentClient.from(new DynamoDBClient({})),
  tableName: caseDocumentsSettings.tableName,
});
const logger = createLogger({ component: LOG_COMPONENTS.worker });
const now = (): Date => new Date();
const documentSources = loadDocumentSources();
const caseDocumentTexts = {
  documents: caseDocuments,
  store: createS3TextStore({ client: s3, bucket: caseDocumentsSettings.artifactsBucketName }),
  documentsPrefix: caseDocumentsSettings.documentsPrefix,
};

const published = createPublishedData({
  store: createS3ObjectStore({ client: s3, bucket: settings.publishedDataBucketName }),
  prefix: settings.publishedDataPrefix,
});

const stepConfirmations = createStepConfirmationsRepository({
  client: s3,
  bucket: settings.artifactsBucketName,
  prefix: settings.stepConfirmationsPrefix,
});

const processBatch = createReportWorkerHandler(
  {
    jobs: createReportJobsRepository({
      client: DynamoDBDocumentClient.from(new DynamoDBClient({})),
      tableName: settings.reportsTableName,
    }),
    artifacts: createReportArtifactsRepository({
      store: createS3ObjectStore({ client: s3, bucket: settings.artifactsBucketName }),
      reportsPrefix: settings.reportsPrefix,
      agentRunsPrefix: settings.agentRunsPrefix,
    }),
    caseData: createPublishedCaseDataSource({
      published,
      listNorms: () => listCachedNorms(settings.leyChileCacheDir),
      documents: documentSources.map((source) => ({
        slug: documentSlug(source),
        title: source.title,
      })),
      listCaseDocuments: (settlementId) => listReadyCaseDocuments(caseDocuments, settlementId),
      loadCaseDocumentTexts: (settlementId) =>
        loadReadyCaseDocumentTexts(caseDocumentTexts, settlementId),
    }),
    routes: procedureRouteCatalog,
    documentChecklists: loadDocumentChecklists(),
    caseDocumentReviews: async (settlementId) =>
      reviewedDocuments(await caseDocuments.listBySettlement(settlementId)),
    stepConfirmations: (settlementId) => stepConfirmations.listBySettlement(settlementId),
    stepKeysFor: (templateId) => procedureTemplates.templates[templateId],
    afterReportSaved: async (reportId, settlementId) => {
      await refreshStoredReport(reportId, settlementId, {
        documents: caseDocuments,
        store: createS3VersionedObjectStore({ client: s3, bucket: settings.artifactsBucketName }),
        reportsPrefix: settings.reportsPrefix,
        knownSources: published.sources,
        now: () => new Date(),
        logger: createLogger({ component: LOG_COMPONENTS.worker }),
      });
    },
    runAgent: createAgentRunner({
      config: settings.agent,
      systemPrompt: readFileSync(resolve(process.cwd(), settings.systemPromptPath), 'utf-8'),
      createClient: lazy(() => createAnthropicClient(settings.agent)),
      createPort: lazy(async () => ({
        ...createCromaLegalResearch({
          query: createCromaQuery({
            baseUrl: settings.cromaBaseUrl,
            apiKey: await readSecretParameter(settings.cromaApiKeyParameterName),
          }),
          perPage: MAX_RESULTS_PER_SEARCH,
          leyChileCacheDir: settings.leyChileCacheDir,
        }),
        readDocument: createRoutedDocumentReader({
          general: createDocumentReaderFrom({
            loadText: createPublishedDocumentLoader({
              store: createS3TextStore({ client: s3, bucket: settings.publishedDataBucketName }),
              prefix: settings.publishedDataPrefix,
            }),
            sources: documentSources,
          }),
          caseDocuments: createCaseDocumentReader(caseDocumentTexts),
          generalSlugs: new Set(documentSources.map(documentSlug)),
        }),
      })),
      now,
    }),
    now,
    runStaleSeconds: settings.runStaleSeconds,
    logger,
  },
  logger,
  { busyMaxReceives: settings.busyMaxReceives },
);

export const handler = (event: SQSEvent, context: Context): Promise<SQSBatchResponse> =>
  processBatch(event, () => context.getRemainingTimeInMillis() - WORKER_DEADLINE_MARGIN_MS);
