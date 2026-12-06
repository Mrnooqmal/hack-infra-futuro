import {
  CASE_TITLE_PARTY_SEPARATOR,
  HONORIFIC_NAME_PATTERN,
  INSTITUTION_MARKERS,
  MIN_REDACTED_NAME_LENGTH,
  PARTY_LIST_SEPARATOR,
  PARTY_NOISE,
  REDACTION_ROLES,
  RUT_PATTERN,
} from '../../constants/name-redaction';

export type RedactionRole = (typeof REDACTION_ROLES)[keyof typeof REDACTION_ROLES];

export interface KnownName {
  name: string;
  role: RedactionRole;
}

const isInstitution = (party: string): boolean => {
  const lower = party.toLowerCase();
  return INSTITUTION_MARKERS.some((marker) => lower.includes(marker));
};

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const namePattern = (name: string): RegExp =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegExp(name.trim()).replace(/\s+/g, '\\s+')}(?![\\p{L}\\p{N}])`,
    'giu',
  );

const splitParties = (side: string): string[] =>
  side
    .replace(PARTY_NOISE, ' ')
    .split(PARTY_LIST_SEPARATOR)
    .map((party) => party.trim())
    .filter((party) => party.length >= MIN_REDACTED_NAME_LENGTH && !isInstitution(party));

export const caseTitleParties = (caseTitle: string | null): KnownName[] => {
  if (!caseTitle) {
    return [];
  }
  const [claimants = '', defendants = ''] = caseTitle.split(CASE_TITLE_PARTY_SEPARATOR);
  return [
    ...splitParties(claimants).map((name) => ({ name, role: REDACTION_ROLES.claimant })),
    ...splitParties(defendants).map((name) => ({ name, role: REDACTION_ROLES.defendant })),
  ];
};

export const namesWithRole = (
  names: ReadonlyArray<string | null | undefined>,
  role: RedactionRole,
): KnownName[] =>
  names
    .map((name) => name?.trim() ?? '')
    .filter((name) => name.length >= MIN_REDACTED_NAME_LENGTH)
    .map((name) => ({ name, role }));

const longestFirst = (names: KnownName[]): KnownName[] =>
  [...names].sort((a, b) => b.name.length - a.name.length);

export const redactNames = (text: string, knownNames: KnownName[]): string => {
  const withKnownNames = longestFirst(knownNames).reduce(
    (current, { name, role }) => current.replace(namePattern(name), role),
    text,
  );
  return withKnownNames
    .replace(RUT_PATTERN, REDACTION_ROLES.rut)
    .replace(
      HONORIFIC_NAME_PATTERN,
      (_match, honorific: string) => `${honorific} ${REDACTION_ROLES.person}`,
    )
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
};
