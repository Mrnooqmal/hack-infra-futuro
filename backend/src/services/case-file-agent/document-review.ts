import type { Land, Source } from '@hif/contracts';
import type { DocumentChecklist, DocumentChecklists } from '../../config/document-checklists';
import {
  CROSS_CHECK_FIELDS,
  CROSS_CHECK_RESULTS,
  DECLARED_DATE_PATTERN,
  DECLARED_ISSUER_PATTERN,
  DECLARED_NUMBER_PATTERN,
  DECLARED_ROL_PATTERN,
  DECLARED_ZONE_PATTERN,
  DOCUMENT_IDENTITY_FIELDS,
  DOCUMENT_IDENTITY_ITEM_ID,
  DOCUMENT_REVIEW_NOTES,
  FICTIONAL_MARKER_PATTERN,
  ZONE_WORD_PATTERN,
} from '../../constants/document-checklists';
import { DOCUMENT_SOURCE_TYPE } from '../../constants/document-uploads';
import { EXCERPT_SEPARATOR } from '../../constants/case-file-agent';

export interface CaseDocumentText {
  slug: string;
  source_id: string;
  title: string;
  text: string;
  retrieved_at: string;
}

type CrossCheckResult = (typeof CROSS_CHECK_RESULTS)[keyof typeof CROSS_CHECK_RESULTS];

export interface CrossCheckFact {
  item_id: string;
  field: string;
  result: CrossCheckResult;
  declared: string | null;
  case_value: unknown;
  note?: string;
  source_ids: string[];
}

export interface DocumentReview {
  slug: string;
  source_id: string;
  checklist_id: string | null;
  marked_fictional: boolean;
  cross_checks: CrossCheckFact[];
}

export interface CaseDocumentsReview {
  checklists: DocumentChecklists;
  documents: DocumentReview[];
  sources: Source[];
}

interface FoundLine {
  line: string;
  value: string;
}

const fold = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const findLine = (text: string, pattern: RegExp): FoundLine | null => {
  for (const line of text.split('\n')) {
    const folded = fold(line);
    const match = folded.match(pattern);
    if (match) {
      const value = match[1] ?? match[0];
      const start = folded.indexOf(value, match.index);
      const original =
        folded.length === line.length ? line.slice(start, start + value.length) : value;
      return { line: line.trim(), value: original };
    }
  }
  return null;
};

const rolKey = (value: string): string => value.replace(/\s+/g, '');

const zoneKey = (value: string): string =>
  fold(value)
    .split(/[.(,;]/)[0]
    ?.replace(ZONE_WORD_PATTERN, '')
    .replace(/[^a-z0-9]/g, '')
    .toUpperCase() ?? '';

const firstMention = (folded: string, terms: string[]): number =>
  Math.min(
    ...terms.map((term) => folded.indexOf(fold(term))).filter((index) => index >= 0),
    Number.POSITIVE_INFINITY,
  );

const identifyChecklist = (text: string, checklists: DocumentChecklists): string | null => {
  const folded = fold(text);
  const [earliest] = Object.entries(checklists)
    .map(([id, checklist]) => ({ id, position: firstMention(folded, checklist.identify_by) }))
    .filter(({ position }) => Number.isFinite(position))
    .sort((left, right) => left.position - right.position);
  return earliest?.id ?? null;
};

interface CompareInput {
  itemId: string;
  field: string;
  found: FoundLine | null;
  caseValue: string | null;
  caseSourceId: string | null | undefined;
  key: (value: string) => string;
  documentSourceId: string;
}

const compare = (input: CompareInput): CrossCheckFact => {
  const declared = input.found ? input.key(input.found.value) : null;
  const caseValue = input.caseValue === null ? null : input.key(input.caseValue);
  const result =
    declared === null
      ? CROSS_CHECK_RESULTS.notDeclared
      : caseValue === null
        ? CROSS_CHECK_RESULTS.noCaseValue
        : declared === caseValue
          ? CROSS_CHECK_RESULTS.match
          : CROSS_CHECK_RESULTS.mismatch;
  return {
    item_id: input.itemId,
    field: input.field,
    result,
    declared,
    case_value: caseValue,
    source_ids: [
      ...(input.found ? [input.documentSourceId] : []),
      ...(input.caseSourceId && caseValue !== null ? [input.caseSourceId] : []),
    ],
  };
};

const risksReference = (itemId: string, land: Land): CrossCheckFact => ({
  item_id: itemId,
  field: CROSS_CHECK_FIELDS.risks,
  result: CROSS_CHECK_RESULTS.referenceOnly,
  declared: null,
  case_value: land.risks.map(({ type, level }) => ({ type, level })),
  note: DOCUMENT_REVIEW_NOTES.risksReference,
  source_ids: [...new Set(land.risks.map((risk) => risk.source_id))],
});

interface DocumentLines {
  issuer: FoundLine | null;
  date: FoundLine | null;
  number: FoundLine | null;
  rol: FoundLine | null;
  zone: FoundLine | null;
  fictional: FoundLine | null;
}

const documentLines = (text: string): DocumentLines => ({
  issuer: findLine(text, DECLARED_ISSUER_PATTERN),
  date: findLine(text, DECLARED_DATE_PATTERN),
  number: findLine(text, DECLARED_NUMBER_PATTERN),
  rol: findLine(text, DECLARED_ROL_PATTERN),
  zone: findLine(text, DECLARED_ZONE_PATTERN),
  fictional: findLine(text, FICTIONAL_MARKER_PATTERN),
});

const presence = (
  itemId: string,
  field: string,
  found: FoundLine | null,
  documentSourceId: string,
): CrossCheckFact => ({
  item_id: itemId,
  field,
  result: found ? CROSS_CHECK_RESULTS.present : CROSS_CHECK_RESULTS.notDeclared,
  declared: found ? found.value.trim() : null,
  case_value: null,
  source_ids: found ? [documentSourceId] : [],
});

const identityChecks = (
  item: DocumentChecklist['items'][number],
  lines: DocumentLines,
  documentSourceId: string,
): CrossCheckFact[] =>
  item.id === DOCUMENT_IDENTITY_ITEM_ID
    ? [
        presence(item.id, DOCUMENT_IDENTITY_FIELDS.issuer, lines.issuer, documentSourceId),
        presence(item.id, DOCUMENT_IDENTITY_FIELDS.date, lines.date, documentSourceId),
        presence(item.id, DOCUMENT_IDENTITY_FIELDS.number, lines.number, documentSourceId),
      ]
    : [];

const itemChecks = (
  item: DocumentChecklist['items'][number],
  lines: DocumentLines,
  land: Land | null,
  documentSourceId: string,
): CrossCheckFact[] => {
  const landCheck = land ? crossCheck(item, lines, land, documentSourceId) : null;
  return [...identityChecks(item, lines, documentSourceId), ...(landCheck ? [landCheck] : [])];
};

const crossCheck = (
  item: DocumentChecklist['items'][number],
  lines: DocumentLines,
  land: Land,
  documentSourceId: string,
): CrossCheckFact | null => {
  switch (item.cross_check) {
    case CROSS_CHECK_FIELDS.rol:
      return compare({
        itemId: item.id,
        field: item.cross_check,
        found: lines.rol,
        caseValue: land.rol,
        caseSourceId: land.vacant.source_id,
        key: rolKey,
        documentSourceId,
      });
    case CROSS_CHECK_FIELDS.zone:
      return compare({
        itemId: item.id,
        field: item.cross_check,
        found: lines.zone,
        caseValue: land.prc_zone?.code ?? null,
        caseSourceId: land.prc_zone?.source_id,
        key: zoneKey,
        documentSourceId,
      });
    case CROSS_CHECK_FIELDS.risks:
      return risksReference(item.id, land);
    default:
      return null;
  }
};

const documentSource = (document: CaseDocumentText, lines: DocumentLines): Source | null => {
  const excerpt = [lines.fictional, lines.number, lines.issuer, lines.date, lines.rol, lines.zone]
    .flatMap((found) => (found ? [found.line] : []))
    .filter((line, index, all) => all.indexOf(line) === index)
    .join(EXCERPT_SEPARATOR);
  return excerpt
    ? {
        id: document.source_id,
        type: DOCUMENT_SOURCE_TYPE,
        title: document.title,
        url: null,
        reference: null,
        excerpt,
        data_date: null,
        retrieved_at: document.retrieved_at,
      }
    : null;
};

const reviewDocument = (
  document: CaseDocumentText,
  checklists: DocumentChecklists,
  land: Land | null,
): { review: DocumentReview; source: Source | null } => {
  const checklistId = identifyChecklist(document.text, checklists);
  const checklist = checklistId ? checklists[checklistId] : undefined;
  const lines = documentLines(document.text);
  const crossChecks = checklist
    ? checklist.items.flatMap((item) => itemChecks(item, lines, land, document.source_id))
    : [];
  return {
    review: {
      slug: document.slug,
      source_id: document.source_id,
      checklist_id: checklistId,
      marked_fictional: lines.fictional !== null,
      cross_checks: crossChecks,
    },
    source: documentSource(document, lines),
  };
};

export const reviewCaseDocuments = (
  documents: CaseDocumentText[],
  checklists: DocumentChecklists,
  land: Land | null,
): CaseDocumentsReview | null => {
  if (documents.length === 0) {
    return null;
  }
  const reviewed = documents.map((document) => reviewDocument(document, checklists, land));
  return {
    checklists,
    documents: reviewed.map(({ review }) => review),
    sources: reviewed.flatMap(({ source }) => (source ? [source] : [])),
  };
};
