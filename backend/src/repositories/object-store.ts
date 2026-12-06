import { GetObjectCommand, NoSuchKey, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { JSON_CONTENT_TYPE } from '../constants/http';

export interface ObjectStore {
  getJson: (key: string) => Promise<unknown>;
  putJson: (key: string, value: unknown) => Promise<void>;
}

export interface S3ObjectStoreOptions {
  client: Pick<S3Client, 'send'>;
  bucket: string;
}

export const createS3ObjectStore = ({ client, bucket }: S3ObjectStoreOptions): ObjectStore => ({
  getJson: async (key) => {
    try {
      const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return Body ? JSON.parse(await Body.transformToString()) : null;
    } catch (error) {
      if (error instanceof NoSuchKey) {
        return null;
      }
      throw error;
    }
  },
  putJson: async (key, value) => {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: JSON.stringify(value),
        ContentType: JSON_CONTENT_TYPE,
      }),
    );
  },
});
