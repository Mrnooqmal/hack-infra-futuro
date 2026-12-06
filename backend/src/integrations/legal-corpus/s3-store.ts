import { GetObjectCommand, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import type { CorpusObjectConfig } from '../../config/legal-corpus';
import {
  CORPUS_CONTENT_TYPE,
  CORPUS_JSON_INDENT,
  S3_CREATE_ONLY_CONDITION,
  S3_MISSING_OBJECT_ERROR,
  S3_PRECONDITION_FAILED_ERROR,
  S3_SAVE_MAX_ATTEMPTS,
} from '../../constants/legal-corpus';
import { emptyCorpus, parseCorpus, type LegalCorpus } from '../../schemas/legal-corpus';
import { mergeCorpora } from '../../services/legal-corpus/corpus-entries';
import type { CorpusStore } from '../../services/legal-corpus/corpus-store';

export type CorpusS3Client = Pick<S3Client, 'send'>;

interface StoredCorpus {
  corpus: LegalCorpus;
  etag: string | undefined;
}

const hasErrorName = (error: unknown, name: string): boolean =>
  error instanceof Error && error.name === name;

export const createS3CorpusStore = (
  client: CorpusS3Client,
  { bucket, key }: CorpusObjectConfig,
  initial: LegalCorpus = emptyCorpus(),
): CorpusStore => {
  let known: StoredCorpus = { corpus: initial, etag: undefined };

  const read = async (): Promise<StoredCorpus> => {
    try {
      const { Body, ETag } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return {
        corpus: parseCorpus(JSON.parse((await Body?.transformToString()) ?? '')),
        etag: ETag,
      };
    } catch (error) {
      if (hasErrorName(error, S3_MISSING_OBJECT_ERROR)) {
        return { corpus: initial, etag: undefined };
      }
      throw error;
    }
  };

  const write = async (corpus: LegalCorpus, etag: string | undefined): Promise<void> => {
    const condition = etag ? { IfMatch: etag } : { IfNoneMatch: S3_CREATE_ONLY_CONDITION };
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: JSON.stringify(parseCorpus(corpus), null, CORPUS_JSON_INDENT),
        ContentType: CORPUS_CONTENT_TYPE,
        ...condition,
      }),
    );
  };

  const saveWithRetries = async (corpus: LegalCorpus, attempt: number): Promise<void> => {
    try {
      await write(corpus, known.etag);
    } catch (error) {
      if (!hasErrorName(error, S3_PRECONDITION_FAILED_ERROR)) {
        throw error;
      }
      if (attempt >= S3_SAVE_MAX_ATTEMPTS) {
        throw new Error(
          `Legal corpus object changed concurrently; gave up after ${S3_SAVE_MAX_ATTEMPTS} attempts`,
        );
      }
      known = await read();
      await saveWithRetries(mergeCorpora(known.corpus, corpus), attempt + 1);
    }
  };

  return {
    load: async () => {
      known = await read();
      return known.corpus;
    },
    save: (corpus) => saveWithRetries(corpus, 1),
  };
};
