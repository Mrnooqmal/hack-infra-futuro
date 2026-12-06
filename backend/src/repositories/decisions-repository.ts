import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { GetCommand, PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { DecisionRecord } from '@hif/contracts';

export interface DecisionsRepository {
  create: (decision: DecisionRecord) => Promise<boolean>;
  get: (decisionId: string) => Promise<DecisionRecord | null>;
}

export interface DecisionsRepositoryOptions {
  client: Pick<DynamoDBDocumentClient, 'send'>;
  tableName: string;
}

export const createDecisionsRepository = ({
  client,
  tableName,
}: DecisionsRepositoryOptions): DecisionsRepository => ({
  create: async (decision) => {
    try {
      await client.send(
        new PutCommand({
          TableName: tableName,
          Item: decision,
          ConditionExpression: 'attribute_not_exists(id)',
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
  get: async (decisionId) => {
    const { Item } = await client.send(
      new GetCommand({ TableName: tableName, Key: { id: decisionId } }),
    );
    return (Item as DecisionRecord | undefined) ?? null;
  },
});
