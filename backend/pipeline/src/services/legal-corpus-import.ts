import type { AgentRun, Source } from '@hif/contracts';
import { CASE_FILE_TOOL_NAMES } from '../../../src/constants/case-file-agent.ts';
import { SOURCE_TITLES } from '../../../src/constants/case-file-agent-messages.ts';
import type { LegalCorpus, SearchKind } from '../../../src/schemas/legal-corpus.ts';
import type {
  DictamenHit,
  RulingHit,
} from '../../../src/services/case-file-agent/legal-research-port.ts';
import {
  addDictamenes,
  addRulings,
  recordSearch,
  wasSearched,
} from '../../../src/services/legal-corpus/corpus-entries.ts';

const DICTAMEN_REFERENCE = /^(.+)\/(\d{4})$/;
const RULING_REFERENCE = /^(.+) rol (.+)$/;

const SEARCH_TOOL_KINDS: Record<string, SearchKind> = {
  [CASE_FILE_TOOL_NAMES.searchDictamenes]: 'dictamen',
  [CASE_FILE_TOOL_NAMES.searchRulings]: 'ruling',
};

interface RecordedSearch {
  kind: SearchKind;
  query: string;
  at: string;
  sourceIds: string[];
}

const recordedSearches = (runs: AgentRun[]): RecordedSearch[] =>
  runs.flatMap((run) =>
    run.steps.flatMap((step) => {
      const kind = SEARCH_TOOL_KINDS[step.tool ?? ''];
      const query = (step.input as { consulta?: string } | null)?.consulta;
      return kind && query ? [{ kind, query, at: step.at, sourceIds: step.source_ids }] : [];
    }),
  );

const dictamenHit = (source: Source): DictamenHit | null => {
  const match = DICTAMEN_REFERENCE.exec(source.reference ?? '');
  const [, number, year] = match ?? [];
  return number && year
    ? {
        id: source.id.slice(source.type.length + 1),
        number,
        year: Number(year),
        title: SOURCE_TITLES.dictamen(number, Number(year)),
        date: source.data_date ?? null,
        url: source.url ?? null,
        text: source.excerpt ?? null,
      }
    : null;
};

const rulingHit = (source: Source): RulingHit | null => {
  const match = RULING_REFERENCE.exec(source.reference ?? '');
  const [, court, rol] = match ?? [];
  return court && rol
    ? {
        court,
        rol,
        title: SOURCE_TITLES.ruling(court, rol),
        date: source.data_date ?? null,
        url: null,
        text: source.excerpt ?? null,
      }
    : null;
};

const addSource = (corpus: LegalCorpus, query: string, source: Source): LegalCorpus => {
  const recorded = { query, retrievedAt: source.retrieved_at };
  const dictamen = source.type === 'contraloria_dictamen' ? dictamenHit(source) : null;
  const ruling = source.type === 'court_ruling' ? rulingHit(source) : null;
  return addRulings(
    addDictamenes(corpus, dictamen ? [dictamen] : [], recorded),
    ruling ? [ruling] : [],
    recorded,
  );
};

export const importFromRuns = (
  corpus: LegalCorpus,
  runs: AgentRun[],
  sources: Source[],
): LegalCorpus => {
  const byId = new Map(sources.map((source) => [source.id, source]));
  return recordedSearches(runs).reduce((current, search) => {
    const found = search.sourceIds.flatMap((id) => byId.get(id) ?? []);
    const withSources = found.reduce(
      (accumulated, source) => addSource(accumulated, search.query, source),
      current,
    );
    return wasSearched(withSources, search.kind, search.query)
      ? withSources
      : recordSearch(
          withSources,
          search.kind,
          { query: search.query, retrievedAt: search.at },
          found.length,
        );
  }, corpus);
};
