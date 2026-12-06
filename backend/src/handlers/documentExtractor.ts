import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { loadDemoLandIds } from '../config/demo-cases';
import { loadDocumentChecklists } from '../config/document-checklists';
import { loadDocumentExtractorConfig } from '../config/document-extractor';
import { LOG_COMPONENTS } from '../constants/logging';
import { createAnthropicClient } from '../integrations/anthropic/client';
import { createDocumentClassifier } from '../integrations/anthropic/document-classifier';
import { createScannedPdfReader } from '../integrations/anthropic/scanned-pdf-reader';
import { createLogger } from '../logging/logger';
import { createCaseDocumentsRepository } from '../repositories/case-documents-repository';
import { createS3DocumentObjectStore } from '../repositories/document-object-store';
import { createS3ObjectStore } from '../repositories/object-store';
import { createPublishedData } from '../repositories/published-data-repository';
import { createReportJobsQuery } from '../repositories/report-jobs-repository';
import { createS3VersionedObjectStore } from '../repositories/versioned-object-store';
import { createCaseLandLoader } from '../services/case-documents/case-land';
import { updateReportFromDocuments } from '../services/report-updates/update-report-from-documents';
import { lazy } from '../services/report-worker/lazy';
import { createDocumentExtractorHandler } from './document-extractor-handler';

const settings = loadDocumentExtractorConfig();
const logger = createLogger({ component: LOG_COMPONENTS.documentExtractor });
const s3 = new S3Client({});
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const documents = createCaseDocumentsRepository({ client: dynamo, tableName: settings.tableName });
const published = createPublishedData({
  store: createS3ObjectStore({ client: s3, bucket: settings.publishedDataBucketName }),
  prefix: settings.publishedDataPrefix,
});

const checklists = loadDocumentChecklists();
const anthropic = lazy(() =>
  createAnthropicClient({
    apiKeyParameterName: settings.anthropicKeyParameterName,
    baseUrl: settings.anthropicBaseUrl,
  }),
);
const scannedPdfReader = lazy(async () =>
  createScannedPdfReader({ client: await anthropic(), model: settings.extractionModel }),
);
const documentClassifier = lazy(async () =>
  createDocumentClassifier({
    client: await anthropic(),
    model: settings.extractionModel,
    checklists,
  }),
);

export const handler: (event: SQSEvent) => Promise<SQSBatchResponse> =
  createDocumentExtractorHandler(
    {
      documents,
      objects: createS3DocumentObjectStore({ client: s3, bucket: settings.artifactsBucketName }),
      checklists,
      loadLand: createCaseLandLoader({ published, landIds: loadDemoLandIds() }),
      updateReport: (settlementId) =>
        updateReportFromDocuments(settlementId, {
          jobs: createReportJobsQuery({
            client: dynamo,
            tableName: settings.reportsTableName,
            settlementIndexName: settings.reportsSettlementIndexName,
            pageSize: settings.reportsQueryPageSize,
          }),
          documents,
          store: createS3VersionedObjectStore({ client: s3, bucket: settings.artifactsBucketName }),
          reportsPrefix: settings.reportsPrefix,
          knownSources: published.sources,
          now: () => new Date(),
          logger,
        }),
      readScannedPdf: async (bytes) => (await scannedPdfReader())(bytes),
      classifyDocument: async (text) => (await documentClassifier())(text),
      documentsPrefix: settings.documentsPrefix,
      maxBytes: settings.maxBytes,
      maxReceives: settings.maxReceives,
      now: () => new Date(),
    },
    logger,
    { bucket: settings.artifactsBucketName, documentsPrefix: settings.documentsPrefix },
  );
