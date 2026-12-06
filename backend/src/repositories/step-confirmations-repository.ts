import {
  GetObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  S3ServiceException,
  type S3Client,
} from '@aws-sdk/client-s3';
import type { StepConfirmation } from '@hif/contracts';
import { JSON_CONTENT_TYPE } from '../constants/http';
import { OBJECT_EXTENSION } from '../constants/reports';

const PRECONDITION_FAILED_STATUS = 412;

const ANY_EXISTING_OBJECT = '*';

export interface StepConfirmationsRepository {
  get: (settlementId: string, confirmationId: string) => Promise<StepConfirmation | null>;
  putIfAbsent: (confirmation: StepConfirmation) => Promise<boolean>;
  listBySettlement: (settlementId: string) => Promise<StepConfirmation[]>;
}

export interface StepConfirmationsRepositoryOptions {
  client: Pick<S3Client, 'send'>;
  bucket: string;
  prefix: string;
}

const isPreconditionFailure = (error: unknown): boolean =>
  error instanceof S3ServiceException &&
  error.$metadata.httpStatusCode === PRECONDITION_FAILED_STATUS;

export const createStepConfirmationsRepository = ({
  client,
  bucket,
  prefix,
}: StepConfirmationsRepositoryOptions): StepConfirmationsRepository => {
  const settlementPrefix = (settlementId: string): string => `${prefix}${settlementId}/`;
  const keyOf = (settlementId: string, confirmationId: string): string =>
    `${settlementPrefix(settlementId)}${confirmationId}${OBJECT_EXTENSION}`;

  const readKey = async (key: string): Promise<StepConfirmation | null> => {
    try {
      const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return Body ? (JSON.parse(await Body.transformToString()) as StepConfirmation) : null;
    } catch (error) {
      if (error instanceof NoSuchKey) {
        return null;
      }
      throw error;
    }
  };

  const keysUnder = async (keyPrefix: string): Promise<string[]> => {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const page = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: keyPrefix,
          ContinuationToken: token,
        }),
      );
      keys.push(...(page.Contents ?? []).flatMap((item) => (item.Key ? [item.Key] : [])));
      token = page.NextContinuationToken;
    } while (token);
    return keys;
  };

  return {
    get: (settlementId, confirmationId) => readKey(keyOf(settlementId, confirmationId)),
    putIfAbsent: async (confirmation) => {
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: keyOf(confirmation.settlement_id, confirmation.id),
            Body: JSON.stringify(confirmation),
            ContentType: JSON_CONTENT_TYPE,
            IfNoneMatch: ANY_EXISTING_OBJECT,
          }),
        );
        return true;
      } catch (error) {
        if (isPreconditionFailure(error)) {
          return false;
        }
        throw error;
      }
    },
    listBySettlement: async (settlementId) => {
      const keys = await keysUnder(settlementPrefix(settlementId));
      const records = await Promise.all(keys.map(readKey));
      return records.flatMap((record) => (record ? [record] : []));
    },
  };
};
