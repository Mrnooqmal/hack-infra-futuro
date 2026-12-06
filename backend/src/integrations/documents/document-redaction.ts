import { redactNames } from '../croma/name-redaction';

const SIGNATORY_PATTERN =
  /([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){1,4})(\s*,\s*)(Alcalde|Secretari[oa][^.,;]*|Director[^.,;]*)/g;

const GREETING_PATTERN =
  /(Saluda a usted,\s*)([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){1,4})(\s*,)/g;

const redactSignatories = (text: string): string =>
  text
    .replace(SIGNATORY_PATTERN, (_match, _name, separator, role) => `[firmante]${separator}${role}`)
    .replace(GREETING_PATTERN, (_match, greeting, _name, comma) => `${greeting}[firmante]${comma}`);

export const redactDocumentText = (text: string): string =>
  redactSignatories(redactNames(text, []));
