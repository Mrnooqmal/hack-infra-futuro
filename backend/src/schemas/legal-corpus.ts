import { z } from 'zod/v4';
import { LEGAL_CORPUS_VERSION, SEARCH_KINDS } from '../constants/legal-corpus';

const nullableText = z.string().nullable();

const dictamenHitSchema = z.strictObject({
  id: z.string().min(1),
  number: z.string().min(1),
  year: z.number().int(),
  title: z.string().min(1),
  date: nullableText,
  url: nullableText,
  text: nullableText,
});

const rulingHitSchema = z.strictObject({
  court: z.string().min(1),
  rol: z.string().min(1),
  title: z.string().min(1),
  date: nullableText,
  url: nullableText,
  text: nullableText,
});

const provenance = {
  topic: z.string().min(1),
  route: z.string().min(1),
  retrieved_at: z.iso.datetime(),
};

const dictamenEntrySchema = z.strictObject({ ...provenance, hit: dictamenHitSchema });

const rulingEntrySchema = z.strictObject({ ...provenance, hit: rulingHitSchema });

const searchRecordSchema = z.strictObject({
  kind: z.enum(SEARCH_KINDS),
  query: z.string().min(1),
  retrieved_at: z.iso.datetime(),
  result_count: z.number().int().nonnegative(),
});

export const legalCorpusSchema = z.strictObject({
  version: z.literal(LEGAL_CORPUS_VERSION),
  live_queries_used: z.number().int().nonnegative(),
  searches: z.array(searchRecordSchema),
  dictamenes: z.array(dictamenEntrySchema),
  rulings: z.array(rulingEntrySchema),
});

export type LegalCorpus = z.infer<typeof legalCorpusSchema>;
export type DictamenEntry = z.infer<typeof dictamenEntrySchema>;
export type RulingEntry = z.infer<typeof rulingEntrySchema>;
export type SearchRecord = z.infer<typeof searchRecordSchema>;
export type SearchKind = SearchRecord['kind'];

export const emptyCorpus = (usedQueries = 0): LegalCorpus => ({
  version: LEGAL_CORPUS_VERSION,
  live_queries_used: usedQueries,
  searches: [],
  dictamenes: [],
  rulings: [],
});

export const parseCorpus = (value: unknown): LegalCorpus => legalCorpusSchema.parse(value);
