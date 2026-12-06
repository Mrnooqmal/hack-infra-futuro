import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import { createFileCorpusStore } from '../../src/integrations/legal-corpus/file-store';
import {
  createS3CorpusStore,
  type CorpusS3Client,
} from '../../src/integrations/legal-corpus/s3-store';
import { emptyCorpus, parseCorpus } from '../../src/schemas/legal-corpus';
import { addDictamenes } from '../../src/services/legal-corpus/corpus-entries';
import { dictamenHit, NOW } from './fixtures';

const filled = () =>
  addDictamenes(emptyCorpus(3), [dictamenHit('A1', 'texto')], {
    query: 'consulta',
    retrievedAt: NOW.toISOString(),
  });

const object = { bucket: 'bucket-de-prueba', key: 'legal-corpus.json' };

describe('file store', () => {
  it('returns the initial corpus when the file does not exist', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'hif-store-')), 'missing', 'corpus.json');
    expect(await createFileCorpusStore(path, emptyCorpus(16)).load()).toEqual(emptyCorpus(16));
  });

  it('saves and loads the same corpus', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'hif-store-')), 'nested', 'corpus.json');
    const store = createFileCorpusStore(path);
    await store.save(filled());
    expect(await store.load()).toEqual(filled());
  });

  it('refuses to load or save a corpus with extra fields', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'hif-store-')), 'corpus.json');
    const invalid = { ...filled(), dictamenes: [{ ...filled().dictamenes[0], raw: {} }] };
    writeFileSync(path, JSON.stringify(invalid));
    const store = createFileCorpusStore(path);
    await expect(store.load()).rejects.toThrow();
    await expect(store.save(invalid as never)).rejects.toThrow();
    expect(readFileSync(path, 'utf-8')).toContain('raw');
  });
});

const s3Double = (body: string | Error) => {
  const commands: unknown[] = [];
  const client: CorpusS3Client = {
    send: (async (command: unknown) => {
      commands.push(command);
      if (body instanceof Error) {
        throw body;
      }
      return { Body: { transformToString: async () => body } };
    }) as CorpusS3Client['send'],
  };
  return { client, commands };
};

describe('S3 store', () => {
  it('reads the configured object', async () => {
    const { client, commands } = s3Double(JSON.stringify(filled()));
    expect(await createS3CorpusStore(client, object).load()).toEqual(filled());
    expect(commands[0]).toBeInstanceOf(GetObjectCommand);
    expect((commands[0] as GetObjectCommand).input).toEqual({
      Bucket: object.bucket,
      Key: object.key,
    });
  });

  it('returns the initial corpus when the object is missing', async () => {
    const missing = Object.assign(new Error('missing'), { name: 'NoSuchKey' });
    const { client } = s3Double(missing);
    expect(await createS3CorpusStore(client, object, emptyCorpus(16)).load()).toEqual(
      emptyCorpus(16),
    );
  });

  it('propagates other read errors', async () => {
    const { client } = s3Double(new Error('denied'));
    await expect(createS3CorpusStore(client, object).load()).rejects.toThrow('denied');
  });

  it('writes the validated corpus as JSON', async () => {
    const { client, commands } = s3Double('');
    await createS3CorpusStore(client, object).save(filled());
    const put = commands[0] as PutObjectCommand;
    expect(put).toBeInstanceOf(PutObjectCommand);
    expect(put.input).toMatchObject({
      Bucket: object.bucket,
      Key: object.key,
      ContentType: 'application/json',
    });
    expect(parseCorpus(JSON.parse(put.input.Body as string))).toEqual(filled());
  });
});

const etagOf = (body: string): string => `"${body.length}-${body.slice(-12)}"`;

const racingS3 = (options: { alwaysConflict?: boolean } = {}) => {
  let body = JSON.stringify(emptyCorpus());
  let writes = 0;
  const conflict = Object.assign(new Error('precondition'), { name: 'PreconditionFailed' });
  const client: CorpusS3Client = {
    send: (async (command: unknown) => {
      if (command instanceof GetObjectCommand) {
        return { ETag: etagOf(body), Body: { transformToString: async () => body } };
      }
      const put = command as PutObjectCommand;
      if (options.alwaysConflict || put.input.IfMatch !== etagOf(body)) {
        throw conflict;
      }
      body = put.input.Body as string;
      writes += 1;
      return {};
    }) as CorpusS3Client['send'],
  };
  return {
    client,
    current: () => parseCorpus(JSON.parse(body)),
    overwriteRemote: (corpus: unknown) => {
      body = JSON.stringify(corpus);
    },
    writes: () => writes,
  };
};

describe('S3 store concurrency', () => {
  it('merges with a concurrent writer instead of overwriting it', async () => {
    const remote = racingS3();
    const store = createS3CorpusStore(remote.client, object);
    await store.load();
    const other = addDictamenes(emptyCorpus(7), [dictamenHit('B2', 'otro')], {
      query: 'otra consulta',
      retrievedAt: NOW.toISOString(),
    });
    remote.overwriteRemote(other);
    await store.save(filled());
    const saved = remote.current();
    expect(saved.dictamenes.map((entry) => entry.hit.id).sort()).toEqual(['A1', 'B2']);
    expect(saved.live_queries_used).toBe(7);
    expect(remote.writes()).toBe(1);
  });

  it('gives up after the bounded retries without overwriting', async () => {
    const remote = racingS3({ alwaysConflict: true });
    const store = createS3CorpusStore(remote.client, object);
    await store.load();
    await expect(store.save(filled())).rejects.toThrow(/concurrently/);
    expect(remote.writes()).toBe(0);
    expect(remote.current()).toEqual(emptyCorpus());
  });
});
