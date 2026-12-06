import {
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import { createS3DocumentObjectStore } from '../../src/repositories/document-object-store';

const storeWith = (send: (command: unknown) => Promise<unknown>) =>
  createS3DocumentObjectStore({ client: { send } as never, bucket: 'bucket' });

describe('S3 document object store', () => {
  it('reads the size with a head request', async () => {
    const sent: unknown[] = [];
    const store = storeWith(async (command) => {
      sent.push(command);
      return { ContentLength: 42 };
    });
    expect(await store.sizeOf('clave')).toBe(42);
    expect(sent[0]).toBeInstanceOf(HeadObjectCommand);
  });

  it('returns null when the object does not exist', async () => {
    const store = storeWith(async () => {
      throw new NotFound({ message: 'no existe', $metadata: {} });
    });
    expect(await store.sizeOf('clave')).toBeNull();
  });

  it('reads the body as bytes', async () => {
    const store = storeWith(async (command) => {
      expect(command).toBeInstanceOf(GetObjectCommand);
      return { Body: { transformToByteArray: async () => new Uint8Array([1, 2]) } };
    });
    expect(await store.readBytes('clave')).toEqual(new Uint8Array([1, 2]));
  });

  it('writes plain UTF-8 text to the same bucket', async () => {
    const sent: PutObjectCommand[] = [];
    const store = storeWith(async (command) => {
      sent.push(command as PutObjectCommand);
      return {};
    });
    await store.writeText('clave', 'texto');
    expect(sent[0]?.input).toMatchObject({
      Bucket: 'bucket',
      Key: 'clave',
      Body: 'texto',
      ContentType: 'text/plain; charset=utf-8',
    });
  });
});
