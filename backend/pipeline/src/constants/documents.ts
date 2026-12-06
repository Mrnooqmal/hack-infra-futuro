export const DOCUMENTS_DIR = ['documents'] as const;

export const EXTRACT_ROUTE = '/global/extract/markdown/v1';

export const LEGAL_DOCUMENTS_CONFIG = 'legal-documents.json';

export const SIGNATORY_ROLES: { pattern: RegExp; placeholder: string }[] = [
  { pattern: /^alcalde/i, placeholder: '[alcalde]' },
  { pattern: /^secretari[oa] municipal/i, placeholder: '[secretario municipal]' },
  { pattern: /^subsecretari/i, placeholder: '[subsecretario]' },
  { pattern: /^secretari/i, placeholder: '[secretario]' },
  { pattern: /^director/i, placeholder: '[director]' },
  { pattern: /^presidente/i, placeholder: '[presidente]' },
  { pattern: /^ministr/i, placeholder: '[ministro]' },
  { pattern: /^contralor/i, placeholder: '[contralor]' },
  { pattern: /^intendente/i, placeholder: '[intendente]' },
  { pattern: /^gobernador/i, placeholder: '[gobernador]' },
  { pattern: /^almirante/i, placeholder: '[almirante]' },
  { pattern: /^general/i, placeholder: '[general]' },
  { pattern: /^comandante/i, placeholder: '[comandante]' },
  { pattern: /^jef/i, placeholder: '[jefe]' },
];

const NAME_WORD = "[A-ZÁÉÍÓÚÑ](?:[a-záéíóúñ'’]+|[A-ZÁÉÍÓÚÑ'’]+|\\.)";
const NAME_PARTICLE = '(?:de|del|la|las|los|y|van|von)';
const NAME = `${NAME_WORD}(?:\\s+(?:${NAME_PARTICLE}\\s+)?${NAME_WORD}){1,5}`;
const ROLE =
  '(?:Alcalde|Secretari[oa]|Subsecretari[oa]|Director[a]?|Presidente|Ministr[oa]|Contralor[a]?|Intendente|Gobernador[a]?|Almirante|General|Comandante|Jef[ea])';
const SIGNATURE_CONTEXT = '(?<=(?:\\.-|\\.|Saluda a usted,)\\s*)';

export const SIGNATURE_NAME = new RegExp(
  `${SIGNATURE_CONTEXT}(${NAME})(\\s*,\\s*)(${ROLE}[^.,;]*)`,
  'g',
);

export const ANY_NAME_BEFORE_ROLE = new RegExp(`(${NAME})(\\s*,\\s*)(${ROLE}[^.,;]*)`, 'g');

export const HONORIFIC_NAME = new RegExp(
  `\\b(?:Sr\\.|Sra\\.|Srta\\.|señor|señora|don|doña)\\s+(${NAME_WORD}(?:\\s+${NAME_WORD})+)`,
  'g',
);
