import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { CORPUS_JSON_INDENT } from '../../constants/legal-corpus';
import { emptyCorpus, parseCorpus, type LegalCorpus } from '../../schemas/legal-corpus';
import type { CorpusStore } from '../../services/legal-corpus/corpus-store';

export const createFileCorpusStore = (
  path: string,
  initial: LegalCorpus = emptyCorpus(),
): CorpusStore => ({
  load: async () =>
    existsSync(path) ? parseCorpus(JSON.parse(await readFile(path, 'utf-8'))) : initial,
  save: async (corpus) => {
    const valid = parseCorpus(corpus);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, `${JSON.stringify(valid, null, CORPUS_JSON_INDENT)}\n`);
  },
});
