import {
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3ServiceException,
  type S3Client,
} from '@aws-sdk/client-s3';
import { JSON_CONTENT_TYPE } from '../constants/http';

const PRECONDITION_FAILED_STATUS = 412;

export interface VersionedValue<Value> {
  value: Value;
  etag: string;
}

export class StaleWriteError extends Error {
  constructor(readonly key: string) {
    super(`Object ${key} changed since it was read`);
    this.name = 'StaleWriteError';
  }
}

export interface VersionedObjectStore {
  getJsonVersioned: (key: string) => Promise<VersionedValue<unknown> | null>;
  putJsonIfMatch: (key: string, value: unknown, etag: string) => Promise<void>;
}

export interface S3VersionedObjectStoreOptions {
  client: Pick<S3Client, 'send'>;
  bucket: string;
}

const isPreconditionFailure = (error: unknown): boolean =>
  error instanceof S3ServiceException &&
  error.$metadata.httpStatusCode === PRECONDITION_FAILED_STATUS;

export const createS3VersionedObjectStore = ({
  client,
  bucket,
}: S3VersionedObjectStoreOptions): VersionedObjectStore => ({
  getJsonVersioned: async (key) => {
    try {
      const { Body, ETag } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!Body || !ETag) {
        return null;
      }
      return { value: JSON.parse(await Body.transformToString()), etag: ETag };
    } catch (error) {
      if (error instanceof NoSuchKey) {
        return null;
      }
      throw error;
    }
  },
  putJsonIfMatch: async (key, value, etag) => {
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: JSON.stringify(value),
          ContentType: JSON_CONTENT_TYPE,
          IfMatch: etag,
        }),
      );
    } catch (error) {
      if (isPreconditionFailure(error)) {
        throw new StaleWriteError(key);
      }
      throw error;
    }
  },
});
