import {
  CAPITALIZED_RUN_PATTERN,
  CASE_TITLE_PARTY_SEPARATOR,
  HONORIFIC_NAME_PATTERN,
  INSTITUTION_MARKERS,
  MIN_NAME_TOKEN_LENGTH,
  MIN_REDACTED_NAME_LENGTH,
  NAME_CONNECTORS,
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

const foldWord = (word: string): string =>
  word
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const connectors = new Set<string>(NAME_CONNECTORS);

const nameTokens = (name: string): string[] =>
  name
    .split(/[\s.]+/)
    .map(foldWord)
    .filter((token) => token.length >= MIN_NAME_TOKEN_LENGTH && !connectors.has(token));

const tokenRoles = (knownNames: KnownName[]): Map<string, RedactionRole> =>
  knownNames.reduce((roles, { name, role }) => {
    nameTokens(name).forEach((token) => roles.has(token) || roles.set(token, role));
    return roles;
  }, new Map<string, RedactionRole>());

const runRole = (run: string, roles: Map<string, RedactionRole>): RedactionRole | undefined =>
  run
    .split(/[ \t]+/)
    .map((word) => roles.get(foldWord(word)))
    .find((role) => role !== undefined);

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

export const redactNames = (text: string, knownNames: KnownName[]): string => {
  const roles = tokenRoles(knownNames);
  return text
    .replace(CAPITALIZED_RUN_PATTERN, (run) => runRole(run, roles) ?? run)
    .replace(RUT_PATTERN, REDACTION_ROLES.rut)
    .replace(
      HONORIFIC_NAME_PATTERN,
      (_match, honorific: string) => `${honorific} ${REDACTION_ROLES.person}`,
    )
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
};
