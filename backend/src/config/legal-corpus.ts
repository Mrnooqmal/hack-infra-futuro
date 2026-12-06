import { z } from 'zod/v4';
import rawConfig from '../../../config/legal-corpus.json' with { type: 'json' };
import { LEGAL_CORPUS_ENV_KEYS } from '../constants/legal-corpus';

const positiveInt = z.number().int().positive();

const topicList = z.array(z.string().min(1));

const legalCorpusConfigSchema = z.strictObject({
  version: z.string(),
  decided_by: z.string(),
  search: z
    .strictObject({
      max_results: positiveInt,
      min_corpus_results: positiveInt,
      min_match_ratio: z.number().gt(0).lte(1),
      min_token_length: positiveInt,
      stem_length: positiveInt,
    })
    .refine((search) => search.min_corpus_results <= search.max_results, {
      message: 'min_corpus_results cannot exceed max_results',
    }),
  quota: z
    .strictObject({
      per_run_limit: positiveInt,
      total_limit: positiveInt,
      used_before_corpus: z.number().int().nonnegative(),
    })
    .refine((quota) => quota.per_run_limit <= quota.total_limit, {
      message: 'per_run_limit cannot exceed total_limit',
    }),
  topics: z.strictObject({
    dictamenes: topicList,
    rulings: topicList,
    settlement_templates: z.strictObject({ dictamenes: topicList, rulings: topicList }),
  }),
});

export type LegalCorpusConfig = z.infer<typeof legalCorpusConfigSchema>;

export interface CorpusObjectConfig {
  bucket: string;
  key: string;
}

export const parseLegalCorpusConfig = (value: unknown): LegalCorpusConfig =>
  legalCorpusConfigSchema.parse(value);

export const legalCorpusConfig: LegalCorpusConfig = parseLegalCorpusConfig(rawConfig);

export const loadCorpusObjectConfig = (
  env: NodeJS.ProcessEnv = process.env,
): CorpusObjectConfig => {
  const missing = LEGAL_CORPUS_ENV_KEYS.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
  return {
    bucket: env.LEGAL_CORPUS_BUCKET as string,
    key: env.LEGAL_CORPUS_OBJECT_KEY as string,
  };
};
