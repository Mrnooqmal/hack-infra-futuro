import { legalCorpusConfig } from '../../../src/config/legal-corpus.ts';
import { createFileCorpusStore } from '../../../src/integrations/legal-corpus/file-store.ts';
import { emptyCorpus } from '../../../src/schemas/legal-corpus.ts';
import type { CromaLegalResearch } from '../../../src/services/case-file-agent/legal-research-port.ts';
import { createCorpusBackedLegalResearch } from '../../../src/services/legal-corpus/corpus-backed-research.ts';
import type { CorpusStore } from '../../../src/services/legal-corpus/corpus-store.ts';
import { createLiveQuota } from '../../../src/services/legal-corpus/live-quota.ts';
import { LEGAL_CORPUS_OUTPUT } from '../constants/legal-corpus.ts';
import { dataPath } from '../constants/paths.ts';

export const createLegalCorpusStore = (): CorpusStore =>
  createFileCorpusStore(
    dataPath(...LEGAL_CORPUS_OUTPUT),
    emptyCorpus(legalCorpusConfig.quota.used_before_corpus),
  );

export const withLegalCorpus = async (live: CromaLegalResearch): Promise<CromaLegalResearch> => {
  const store = createLegalCorpusStore();
  return createCorpusBackedLegalResearch({
    corpus: await store.load(),
    live,
    store,
    quota: createLiveQuota(legalCorpusConfig.quota),
    config: legalCorpusConfig,
  });
};
