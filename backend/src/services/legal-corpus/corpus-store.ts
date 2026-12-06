import type { LegalCorpus } from '../../schemas/legal-corpus';

export interface CorpusStore {
  load: () => Promise<LegalCorpus>;
  save: (corpus: LegalCorpus) => Promise<void>;
}
