import {
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { TEXT_CONTENT_TYPE } from '../constants/http';

export interface DocumentObjectStore {
  sizeOf: (key: string) => Promise<number | null>;
  readBytes: (key: string) => Promise<Uint8Array>;
  writeText: (key: string, text: string) => Promise<void>;
}

export interface S3DocumentObjectStoreOptions {
  client: Pick<S3Client, 'send'>;
  bucket: string;
}

export const createS3DocumentObjectStore = ({
  client,
  bucket,
}: S3DocumentObjectStoreOptions): DocumentObjectStore => ({
  sizeOf: async (key) => {
    try {
      const { ContentLength } = await client.send(
        new HeadObjectCommand({ Bucket: bucket, Key: key }),
      );
      return ContentLength ?? null;
    } catch (error) {
      if (error instanceof NotFound) {
        return null;
      }
      throw error;
    }
  },
  readBytes: async (key) => {
    const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!Body) {
      throw new Error('Object has no body');
    }
    return Body.transformToByteArray();
  },
  writeText: async (key, text) => {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: text,
        ContentType: TEXT_CONTENT_TYPE,
      }),
    );
  },
});
