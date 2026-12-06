import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { ApiError, CaseDocument, DocumentReview } from '@hif/contracts';
import {
  DOCUMENT_STATUS,
  FIRST_DOCUMENT_VERSION,
  type DocumentRetiredReason,
} from '../constants/document-uploads';
import { isActiveDocument } from './document-lifecycle';

export interface DocumentCompletion {
  extraction: 'text' | 'ocr';
  pages: number | null;
  review?: DocumentReview;
  updatedAt: string;
}

export interface DocumentFailure {
  error: ApiError;
  updatedAt: string;
}

export interface DocumentRetirement {
  reason: DocumentRetiredReason;
  replacedBy: string | null;
  at: string;
}

export interface CaseDocumentsRepository {
  create: (document: CaseDocument) => Promise<boolean>;
  get: (settlementId: string, documentId: string) => Promise<CaseDocument | null>;
  listBySettlement: (settlementId: string) => Promise<CaseDocument[]>;
  listAllBySettlement: (settlementId: string) => Promise<CaseDocument[]>;
  retire: (
    settlementId: string,
    documentId: string,
    retirement: DocumentRetirement,
  ) => Promise<boolean>;
  markProcessing: (settlementId: string, documentId: string, updatedAt: string) => Promise<boolean>;
  complete: (
    settlementId: string,
    documentId: string,
    completion: DocumentCompletion,
  ) => Promise<boolean>;
  fail: (settlementId: string, documentId: string, failure: DocumentFailure) => Promise<boolean>;
}

export interface CaseDocumentsRepositoryOptions {
  client: Pick<DynamoDBDocumentClient, 'send'>;
  tableName: string;
}

const STATUS_NAME = { '#status': 'status' };

const ERROR_NAME = { '#error': 'error' };

const completionExpression = (completion: DocumentCompletion): string =>
  `SET #status = :ready, extraction = :extraction, pages = :pages, updated_at = :updatedAt${
    completion.review ? ', review = :review' : ''
  } REMOVE #error`;

const NOT_RETIRED = 'attribute_not_exists(retired_at)';

const withNotRetired = (condition: string): string => `(${condition}) AND ${NOT_RETIRED}`;

const normalized = (item: CaseDocument): CaseDocument => ({
  ...item,
  series_id: item.series_id ?? item.document_id,
  version: item.version ?? FIRST_DOCUMENT_VERSION,
});

const isConditionFailure = (error: unknown): boolean =>
  error instanceof ConditionalCheckFailedException;

export const createCaseDocumentsRepository = ({
  client,
  tableName,
}: CaseDocumentsRepositoryOptions): CaseDocumentsRepository => {
  const update = async (
    settlementId: string,
    documentId: string,
    command: Pick<
      UpdateCommand['input'],
      | 'UpdateExpression'
      | 'ConditionExpression'
      | 'ExpressionAttributeNames'
      | 'ExpressionAttributeValues'
    >,
  ): Promise<boolean> => {
    try {
      await client.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { settlement_id: settlementId, document_id: documentId },
          ...command,
        }),
      );
      return true;
    } catch (error) {
      if (isConditionFailure(error)) {
        return false;
      }
      throw error;
    }
  };

  const listAllBySettlement = async (settlementId: string): Promise<CaseDocument[]> => {
    const documents: CaseDocument[] = [];
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = await client.send(
        new QueryCommand({
          TableName: tableName,
          KeyConditionExpression: 'settlement_id = :settlement',
          ExpressionAttributeValues: { ':settlement': settlementId },
          ConsistentRead: true,
          ExclusiveStartKey: startKey,
        }),
      );
      documents.push(...((page.Items as CaseDocument[] | undefined) ?? []).map(normalized));
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return documents;
  };

  return {
    create: async (document) => {
      try {
        await client.send(
          new PutCommand({
            TableName: tableName,
            Item: document,
            ConditionExpression: 'attribute_not_exists(document_id)',
          }),
        );
        return true;
      } catch (error) {
        if (isConditionFailure(error)) {
          return false;
        }
        throw error;
      }
    },
    get: async (settlementId, documentId) => {
      const { Item } = await client.send(
        new GetCommand({
          TableName: tableName,
          Key: { settlement_id: settlementId, document_id: documentId },
          ConsistentRead: true,
        }),
      );
      return Item ? normalized(Item as CaseDocument) : null;
    },
    listAllBySettlement,
    listBySettlement: async (settlementId) =>
      (await listAllBySettlement(settlementId)).filter(isActiveDocument),
    retire: (settlementId, documentId, retirement) =>
      update(settlementId, documentId, {
        UpdateExpression:
          'SET retired_at = :retiredAt, retired_reason = :reason, replaced_by = :replacedBy',
        ConditionExpression: `attribute_exists(document_id) AND ${NOT_RETIRED}`,
        ExpressionAttributeValues: {
          ':retiredAt': retirement.at,
          ':reason': retirement.reason,
          ':replacedBy': retirement.replacedBy,
        },
      }),
    markProcessing: (settlementId, documentId, updatedAt) =>
      update(settlementId, documentId, {
        UpdateExpression: 'SET #status = :processing, updated_at = :updatedAt',
        ConditionExpression: withNotRetired('#status IN (:pendingUpload, :processing)'),
        ExpressionAttributeNames: STATUS_NAME,
        ExpressionAttributeValues: {
          ':processing': DOCUMENT_STATUS.processing,
          ':pendingUpload': DOCUMENT_STATUS.pendingUpload,
          ':updatedAt': updatedAt,
        },
      }),
    complete: (settlementId, documentId, completion) =>
      update(settlementId, documentId, {
        UpdateExpression: completionExpression(completion),
        ConditionExpression: withNotRetired('#status = :processing'),
        ExpressionAttributeNames: { ...STATUS_NAME, ...ERROR_NAME },
        ExpressionAttributeValues: {
          ':ready': DOCUMENT_STATUS.ready,
          ':processing': DOCUMENT_STATUS.processing,
          ':extraction': completion.extraction,
          ':pages': completion.pages,
          ':updatedAt': completion.updatedAt,
          ...(completion.review ? { ':review': completion.review } : {}),
        },
      }),
    fail: (settlementId, documentId, failure) =>
      update(settlementId, documentId, {
        UpdateExpression: 'SET #status = :failed, #error = :error, updated_at = :updatedAt',
        ConditionExpression: withNotRetired('#status IN (:pendingUpload, :processing)'),
        ExpressionAttributeNames: { ...STATUS_NAME, ...ERROR_NAME },
        ExpressionAttributeValues: {
          ':failed': DOCUMENT_STATUS.failed,
          ':pendingUpload': DOCUMENT_STATUS.pendingUpload,
          ':processing': DOCUMENT_STATUS.processing,
          ':error': failure.error,
          ':updatedAt': failure.updatedAt,
        },
      }),
  };
};
