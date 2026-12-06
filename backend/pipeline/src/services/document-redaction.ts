import {
  ANY_NAME_BEFORE_ROLE,
  HONORIFIC_NAME,
  SIGNATORY_ROLES,
  SIGNATURE_NAME,
} from '../constants/documents.ts';

const PLACEHOLDER = /^\[/;
const FALLBACK_PLACEHOLDER = '[firmante]';

const placeholderFor = (role: string): string =>
  SIGNATORY_ROLES.find((r) => r.pattern.test(role.trim()))?.placeholder ?? FALLBACK_PLACEHOLDER;

export const redactSignatories = (text: string): string =>
  text.replace(
    SIGNATURE_NAME,
    (_match, _name, separator: string, role: string) =>
      `${placeholderFor(role)}${separator}${role}`,
  );

export const remainingSignatories = (text: string): string[] =>
  [...text.matchAll(SIGNATURE_NAME)]
    .map((m) => m[1] ?? '')
    .filter((name) => !PLACEHOLDER.test(name));

export const personNameCandidates = (text: string): string[] => [
  ...[...text.matchAll(ANY_NAME_BEFORE_ROLE)].map((m) => `${m[1]}, ${m[3]}`),
  ...[...text.matchAll(HONORIFIC_NAME)].map((m) => m[0]),
];
