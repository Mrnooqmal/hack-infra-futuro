import { z } from 'zod/v4';

const nullableText = z.string().nullish();
const textList = z.array(z.string()).nullish();

export const dictamenResultSchema = z.object({
  id: z.string(),
  number: z.string(),
  year: z.number(),
  issued_date: nullableText,
  subject: nullableText,
  legal_sources: nullableText,
  recipients: nullableText,
  attorneys: nullableText,
  official_url: nullableText,
});

export const rulingResultSchema = z.object({
  id: z.string(),
  case_number: nullableText,
  ruling_date: nullableText,
  court: z.string(),
  case_title: nullableText,
  outcome: nullableText,
  appeal_type: nullableText,
  matters: textList,
  descriptors: textList,
  cited_norms: textList,
  judges: textList,
  signatories: textList,
  drafting_judge: nullableText,
  rapporteur: nullableText,
});

export const searchBodySchema = <Item extends z.ZodType>(item: Item) =>
  z.object({ data: z.object({ results: z.array(item) }) });

export const leyChileArticleSchema = z.object({
  norm_id: z.string(),
  norm_name: nullableText,
  kind: nullableText,
  name: nullableText,
  text: nullableText,
  transitory: z.boolean().nullish(),
});

export const leyChileNormBodySchema = z.object({
  data: z.object({
    norm: z
      .object({
        norm_id: z.string(),
        name: nullableText,
        title: nullableText,
        official_url: nullableText,
        articles: z.array(leyChileArticleSchema).nullish(),
      })
      .nullish(),
  }),
});

export const leyChileArticlesSearchBodySchema = z.object({
  data: z.object({ results: z.array(leyChileArticleSchema.passthrough()).nullish() }),
});

export type DictamenResult = z.infer<typeof dictamenResultSchema>;
export type RulingResult = z.infer<typeof rulingResultSchema>;
export type LeyChileArticle = z.infer<typeof leyChileArticleSchema>;
