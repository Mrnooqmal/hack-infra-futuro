import { GetObjectCommand, NoSuchKey, type S3Client } from '@aws-sdk/client-s3';

export interface TextStore {
  getText: (key: string) => Promise<string | null>;
}

export interface S3TextStoreOptions {
  client: Pick<S3Client, 'send'>;
  bucket: string;
}

export const createS3TextStore = ({ client, bucket }: S3TextStoreOptions): TextStore => ({
  getText: async (key) => {
    try {
      const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return Body ? await Body.transformToString() : null;
    } catch (error) {
      if (error instanceof NoSuchKey) {
        return null;
      }
      throw error;
    }
  },
});
