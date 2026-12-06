import { randomBytes } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { SQSClient } from '@aws-sdk/client-sqs';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { loadCaseAssistantConfig } from '../config/case-assistant';
import { loadAllowedSettlementIds } from '../config/demo-cases';
import { loadDocumentsApiConfig } from '../config/documents-api';
import { loadDecisionsApiConfig } from '../config/decisions-api';
import { loadReportsApiConfig } from '../config/reports-api';
import { DOCUMENT_ID_BYTES } from '../constants/document-uploads';
import { LOG_COMPONENTS } from '../constants/logging';
import { createAnthropicClient } from '../integrations/anthropic/client';
import { createCaseAssistantModel } from '../integrations/anthropic/case-assistant';
import { createDocumentEventsQueue } from '../integrations/queue/document-events-queue';
import { createReportQueue } from '../integrations/queue/report-queue';
import { createS3UploadUrlSigner } from '../integrations/storage/upload-url-signer';
import { createLogger } from '../logging/logger';
import { lazy } from '../services/report-worker/lazy';
import { createCaseDocumentsRepository } from '../repositories/case-documents-repository';
import { createDecisionArtifactsRepository } from '../repositories/decision-artifacts-repository';
import { createDecisionsRepository } from '../repositories/decisions-repository';
import { createS3ObjectStore } from '../repositories/object-store';
import { createStepConfirmationsRepository } from '../repositories/step-confirmations-repository';
import { createS3VersionedObjectStore } from '../repositories/versioned-object-store';
import { createReportArtifactsRepository } from '../repositories/report-artifacts-repository';
import {
  createReportJobsQuery,
  createReportJobsRepository,
} from '../repositories/report-jobs-repository';
import { createApiHandler } from './api-router';
import { buildAssistantRoutes } from './assistant-routes';
import { buildDocumentRoutes } from './documents-routes';
import { buildDecisionRoutes } from './decisions-routes';
import { health } from './health';
import { buildReportRoutes } from './reports-routes';
import { buildStepConfirmationRoutes } from './step-confirmations-routes';

const settings = loadReportsApiConfig();
const documentSettings = loadDocumentsApiConfig();
const allowedSettlementIds = loadAllowedSettlementIds();
const decisionSettings = loadDecisionsApiConfig();
const documents = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const assistantSettings = loadCaseAssistantConfig();
const assistantModel = lazy(async () =>
  createCaseAssistantModel({
    client: await createAnthropicClient({
      apiKeyParameterName: assistantSettings.anthropicKeyParameterName,
      baseUrl: assistantSettings.anthropicBaseUrl,
    }),
    model: assistantSettings.model,
  }),
);

export const handler = createApiHandler(
  {
    ...buildDecisionRoutes({
      decisions: createDecisionsRepository({
        client: documents,
        tableName: decisionSettings.decisionsTableName,
      }),
      artifacts: createDecisionArtifactsRepository({
        store: createS3ObjectStore({
          client: new S3Client({}),
          bucket: decisionSettings.artifactsBucketName,
        }),
        decisionsPrefix: decisionSettings.decisionsPrefix,
      }),
    }),
    'GET /api/health': async () => health(),
    ...buildReportRoutes({
      jobs: createReportJobsRepository({ client: documents, tableName: settings.reportsTableName }),
      query: createReportJobsQuery({
        client: documents,
        tableName: settings.reportsTableName,
        settlementIndexName: settings.settlementIndexName,
        pageSize: settings.queryPageSize,
      }),
      artifacts: createReportArtifactsRepository({
        store: createS3ObjectStore({
          client: new S3Client({}),
          bucket: settings.artifactsBucketName,
        }),
        reportsPrefix: settings.reportsPrefix,
        agentRunsPrefix: settings.agentRunsPrefix,
      }),
      queue: createReportQueue({ client: new SQSClient({}), queueUrl: settings.reportQueueUrl }),
      allowedSettlementIds,
      now: () => new Date(),
      pendingRequeueSeconds: settings.pendingRequeueSeconds,
      runStaleSeconds: settings.runStaleSeconds,
      staleMarginSeconds: settings.staleMarginSeconds,
      logger: createLogger({ component: LOG_COMPONENTS.api }),
    }),
    ...buildStepConfirmationRoutes({
      jobs: createReportJobsQuery({
        client: documents,
        tableName: settings.reportsTableName,
        settlementIndexName: settings.settlementIndexName,
        pageSize: settings.queryPageSize,
      }),
      confirmations: createStepConfirmationsRepository({
        client: new S3Client({}),
        bucket: settings.artifactsBucketName,
        prefix: settings.stepConfirmationsPrefix,
      }),
      store: createS3VersionedObjectStore({
        client: new S3Client({}),
        bucket: settings.artifactsBucketName,
      }),
      reportsPrefix: settings.reportsPrefix,
      now: () => new Date(),
    }),
    ...buildDocumentRoutes({
      documents: createCaseDocumentsRepository({
        client: documents,
        tableName: documentSettings.tableName,
      }),
      signer: createS3UploadUrlSigner({
        client: new S3Client({ requestChecksumCalculation: 'WHEN_REQUIRED' }),
        bucket: documentSettings.artifactsBucketName,
        kmsKeyArn: documentSettings.dataKeyArn,
      }),
      events: createDocumentEventsQueue({
        client: new SQSClient({}),
        queueUrl: documentSettings.documentQueueUrl,
      }),
      allowedSettlementIds,
      now: () => new Date(),
      newDocumentId: () => randomBytes(DOCUMENT_ID_BYTES).toString('hex'),
      documentsPrefix: documentSettings.documentsPrefix,
      maxBytes: documentSettings.maxBytes,
      maxPerSettlement: documentSettings.maxPerSettlement,
      uploadUrlTtlSeconds: documentSettings.uploadUrlTtlSeconds,
      pendingUploadExpirySeconds: documentSettings.pendingUploadExpirySeconds,
      logger: createLogger({ component: LOG_COMPONENTS.api }),
    }),
    ...buildAssistantRoutes({
      query: createReportJobsQuery({
        client: documents,
        tableName: settings.reportsTableName,
        settlementIndexName: settings.settlementIndexName,
        pageSize: settings.queryPageSize,
      }),
      artifacts: createReportArtifactsRepository({
        store: createS3ObjectStore({
          client: new S3Client({}),
          bucket: settings.artifactsBucketName,
        }),
        reportsPrefix: settings.reportsPrefix,
        agentRunsPrefix: settings.agentRunsPrefix,
      }),
      documents: createCaseDocumentsRepository({
        client: documents,
        tableName: assistantSettings.caseDocumentsTableName,
      }),
      ask: async (caseFile, question) => (await assistantModel())(caseFile, question),
      allowedSettlementIds,
    }),
  },
  createLogger({ component: LOG_COMPONENTS.api }),
);
