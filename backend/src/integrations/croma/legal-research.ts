import { CROMA_HTTP_OK, CROMA_LEGAL_ROUTES } from '../../constants/croma-legal';
import { REDACTION_ROLES } from '../../constants/name-redaction';
import { SOURCE_TITLES } from '../../constants/case-file-agent-messages';
import type {
  CromaLegalResearch,
  DictamenHit,
  RulingHit,
} from '../../services/case-file-agent/legal-research-port';
import { caseTitleParties, namesWithRole, redactNames, type KnownName } from './name-redaction';
import { createLeyChileCacheReader } from './ley-chile-cache';
import {
  dictamenResultSchema,
  rulingResultSchema,
  searchBodySchema,
  type DictamenResult,
  type RulingResult,
} from './legal-schemas';

type JsonBody = Record<string, string | number>;

export interface CromaReply {
  status: number;
  cuerpo: Record<string, unknown> | null;
}

export type CromaQuery = (route: string, body: JsonBody) => Promise<CromaReply>;

export interface CromaLegalResearchOptions {
  query: CromaQuery;
  perPage: number;
  leyChileCacheDir: string;
}

const searchResults = async <Item>(
  options: CromaLegalResearchOptions,
  route: string,
  query: string,
  parse: (cuerpo: unknown) => Item[],
): Promise<Item[]> => {
  const reply = await options.query(route, { query, per_page: options.perPage });
  if (reply.status !== CROMA_HTTP_OK) {
    throw new Error(`Croma ${route} answered ${reply.status}`);
  }
  return parse(reply.cuerpo);
};

const dictamenNames = (result: DictamenResult): KnownName[] => [
  ...namesWithRole((result.recipients ?? '').split(/[;,]/), REDACTION_ROLES.recipient),
  ...namesWithRole((result.attorneys ?? '').split(/[;,\s]+/), REDACTION_ROLES.attorney),
];

const rulingNames = (result: RulingResult): KnownName[] => [
  ...caseTitleParties(result.case_title ?? null),
  ...namesWithRole(result.judges ?? [], REDACTION_ROLES.judge),
  ...namesWithRole(result.signatories ?? [], REDACTION_ROLES.signatory),
  ...namesWithRole([result.drafting_judge], REDACTION_ROLES.draftingJudge),
  ...namesWithRole([result.rapporteur], REDACTION_ROLES.rapporteur),
];

const redactedOrNull = (text: string | null | undefined, names: KnownName[]): string | null =>
  text?.trim() ? redactNames(text, names) : null;

export const toDictamenHit = (result: DictamenResult): DictamenHit => ({
  id: result.id,
  number: result.number,
  year: result.year,
  title: SOURCE_TITLES.dictamen(result.number, result.year),
  date: result.issued_date ?? null,
  url: result.official_url ?? null,
  text: redactedOrNull(result.subject, dictamenNames(result)),
});

const nonEmptyList = (items: string[] | null | undefined): string[] | null =>
  items && items.length > 0 ? items : null;

const withValue = <Value>(value: Value | null | undefined, format: (value: Value) => string) =>
  value ? format(value) : null;

const rulingText = (result: RulingResult): string | null => {
  const parts = [
    withValue(result.appeal_type, SOURCE_TITLES.rulingAppealType),
    withValue(nonEmptyList(result.matters), SOURCE_TITLES.rulingMatters),
    withValue(nonEmptyList(result.descriptors), SOURCE_TITLES.rulingDescriptors),
    withValue(nonEmptyList(result.cited_norms), SOURCE_TITLES.rulingCitedNorms),
    withValue(result.outcome, SOURCE_TITLES.rulingOutcome),
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' ') : null;
};

export const toRulingHit = (result: RulingResult): RulingHit | null =>
  result.case_number
    ? {
        court: result.court,
        rol: result.case_number,
        title: SOURCE_TITLES.ruling(result.court, result.case_number),
        date: result.ruling_date ?? null,
        url: null,
        text: redactedOrNull(rulingText(result), rulingNames(result)),
      }
    : null;

const parseDictamenes = (cuerpo: unknown): DictamenHit[] =>
  searchBodySchema(dictamenResultSchema).parse(cuerpo).data.results.map(toDictamenHit);

const parseRulings = (cuerpo: unknown): RulingHit[] =>
  searchBodySchema(rulingResultSchema)
    .parse(cuerpo)
    .data.results.map(toRulingHit)
    .filter((hit): hit is RulingHit => hit !== null);

const interleave = <Item>(first: Item[], second: Item[]): Item[] =>
  Array.from({ length: Math.max(first.length, second.length) }, (_, index) => [
    first[index],
    second[index],
  ])
    .flat()
    .filter((item): item is Item => item !== undefined);

export const createCromaLegalResearch = (
  options: CromaLegalResearchOptions,
): CromaLegalResearch => ({
  searchDictamenes: (query) =>
    searchResults(options, CROMA_LEGAL_ROUTES.dictamenesSearch, query, parseDictamenes),
  searchRulings: async (query) => {
    const [supreme, appeals] = await Promise.all([
      searchResults(options, CROMA_LEGAL_ROUTES.supremeCourtSearch, query, parseRulings),
      searchResults(options, CROMA_LEGAL_ROUTES.appealsCourtSearch, query, parseRulings),
    ]);
    return interleave(supreme, appeals);
  },
  readArticle: createLeyChileCacheReader(options.leyChileCacheDir),
});
