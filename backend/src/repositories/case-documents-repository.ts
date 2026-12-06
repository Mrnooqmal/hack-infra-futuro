import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  GetCommand,
  PutCommand,
  QueryCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { CaseDocument } from '@hif/contracts';

export interface CaseDocumentsRepository {
  create: (document: CaseDocument) => Promise<boolean>;
  get: (settlementId: string, documentId: string) => Promise<CaseDocument | null>;
  listBySettlement: (settlementId: string) => Promise<CaseDocument[]>;
}

export interface CaseDocumentsRepositoryOptions {
  client: Pick<DynamoDBDocumentClient, 'send'>;
  tableName: string;
}

export const createCaseDocumentsRepository = ({
  client,
  tableName,
}: CaseDocumentsRepositoryOptions): CaseDocumentsRepository => ({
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
      if (error instanceof ConditionalCheckFailedException) {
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
    return (Item as CaseDocument | undefined) ?? null;
  },
  listBySettlement: async (settlementId) => {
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
      documents.push(...((page.Items as CaseDocument[] | undefined) ?? []));
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return documents;
  },
});
