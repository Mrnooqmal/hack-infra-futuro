import { GREETING_NAME, SIGNATORY_ROLES, SIGNATURE_NAME } from '../constants/documents.ts';

const placeholderFor = (role: string): string =>
  SIGNATORY_ROLES.find((r) => r.pattern.test(role.trim()))?.placeholder ?? '[firmante]';

export const redactSignatories = (text: string): string =>
  text
    .replace(
      SIGNATURE_NAME,
      (_match, _name, separator: string, role: string) =>
        `${placeholderFor(role)}${separator}${role}`,
    )
    .replace(
      GREETING_NAME,
      (_match, greeting: string, _name, comma: string) => `${greeting}[firmante]${comma}`,
    );

export const remainingSignatories = (text: string): string[] =>
  [...text.matchAll(SIGNATURE_NAME)].map((m) => m[1] ?? '').filter((name) => !name.startsWith('['));
