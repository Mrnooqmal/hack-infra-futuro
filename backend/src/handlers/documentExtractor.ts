import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { loadDocumentExtractorConfig } from '../config/document-extractor';
import { LOG_COMPONENTS } from '../constants/logging';
import { createAnthropicClient } from '../integrations/anthropic/client';
import { createScannedPdfReader } from '../integrations/anthropic/scanned-pdf-reader';
import { createLogger } from '../logging/logger';
import { createCaseDocumentsRepository } from '../repositories/case-documents-repository';
import { createS3DocumentObjectStore } from '../repositories/document-object-store';
import { lazy } from '../services/report-worker/lazy';
import { createDocumentExtractorHandler } from './document-extractor-handler';

const settings = loadDocumentExtractorConfig();
const logger = createLogger({ component: LOG_COMPONENTS.documentExtractor });

const scannedPdfReader = lazy(async () =>
  createScannedPdfReader({
    client: await createAnthropicClient({
      apiKeyParameterName: settings.anthropicKeyParameterName,
      baseUrl: settings.anthropicBaseUrl,
    }),
    model: settings.extractionModel,
  }),
);

export const handler: (event: SQSEvent) => Promise<SQSBatchResponse> =
  createDocumentExtractorHandler(
    {
      documents: createCaseDocumentsRepository({
        client: DynamoDBDocumentClient.from(new DynamoDBClient({})),
        tableName: settings.tableName,
      }),
      objects: createS3DocumentObjectStore({
        client: new S3Client({}),
        bucket: settings.artifactsBucketName,
      }),
      readScannedPdf: async (bytes) => (await scannedPdfReader())(bytes),
      documentsPrefix: settings.documentsPrefix,
      maxBytes: settings.maxBytes,
      maxReceives: settings.maxReceives,
      now: () => new Date(),
    },
    logger,
    { bucket: settings.artifactsBucketName, documentsPrefix: settings.documentsPrefix },
  );
