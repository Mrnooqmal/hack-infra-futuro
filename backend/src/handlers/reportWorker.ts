import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Context, SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { loadDocumentSources } from '../config/legal-documents';
import { loadReportWorkerConfig } from '../config/report-worker';
import { MAX_RESULTS_PER_SEARCH } from '../constants/case-file-agent';
import { LOG_COMPONENTS } from '../constants/logging';
import { WORKER_DEADLINE_MARGIN_MS } from '../constants/reports';
import { createAnthropicClient, readSecretParameter } from '../integrations/anthropic/client';
import { createCromaQuery } from '../integrations/croma-http/croma-query';
import { listCachedNorms } from '../integrations/croma/ley-chile-cache';
import { createCromaLegalResearch } from '../integrations/croma/legal-research';
import { createDocumentReaderFrom } from '../integrations/documents/document-reader';
import { createPublishedDocumentLoader } from '../integrations/documents/published-documents';
import { createLogger } from '../logging/logger';
import { createS3ObjectStore } from '../repositories/object-store';
import { createPublishedData } from '../repositories/published-data-repository';
import { createS3TextStore } from '../repositories/text-store';
import { createReportArtifactsRepository } from '../repositories/report-artifacts-repository';
import { createReportJobsRepository } from '../repositories/report-jobs-repository';
import { createAgentRunner } from '../services/report-worker/agent-runner';
import { documentSlug } from '../../pipeline/src/services/readable-documents.ts';
import { createPublishedCaseDataSource } from '../services/report-worker/case-data';
import { lazy } from '../services/report-worker/lazy';
import { procedureRouteCatalog } from '../services/report-worker/route-catalog';
import { createReportWorkerHandler } from './report-worker-handler';

const settings = loadReportWorkerConfig();
const s3 = new S3Client({});
const logger = createLogger({ component: LOG_COMPONENTS.worker });
const now = (): Date => new Date();
const documentSources = loadDocumentSources();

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
      published: createPublishedData({
        store: createS3ObjectStore({ client: s3, bucket: settings.publishedDataBucketName }),
        prefix: settings.publishedDataPrefix,
      }),
      listNorms: () => listCachedNorms(settings.leyChileCacheDir),
      documents: documentSources.map((source) => ({
        slug: documentSlug(source),
        title: source.title,
      })),
    }),
    routes: procedureRouteCatalog,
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
        readDocument: createDocumentReaderFrom({
          loadText: createPublishedDocumentLoader({
            store: createS3TextStore({ client: s3, bucket: settings.publishedDataBucketName }),
            prefix: settings.publishedDataPrefix,
          }),
          sources: documentSources,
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
