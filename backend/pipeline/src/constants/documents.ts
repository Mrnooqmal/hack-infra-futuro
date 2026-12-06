export const DOCUMENTS_DIR = ['documents'] as const;

export const ORDINANCE_DOCUMENT = {
  slug: 'ordenanza-prc-vina',
  extractRoute: '/global/extract/markdown/v1',
  extractBody: { url: 'https://www.bcn.cl/leychile/navegar?idNorma=208029' },
  title:
    'Ordenanza del Plan Regulador Comunal de Viña del Mar, D.A. 10.949 de 2002, versión limpia',
} as const;

export const SIGNATORY_ROLES: { pattern: RegExp; placeholder: string }[] = [
  { pattern: /^alcalde/i, placeholder: '[alcalde]' },
  { pattern: /^secretari[oa] municipal/i, placeholder: '[secretario municipal]' },
  { pattern: /^secretari/i, placeholder: '[secretario]' },
  { pattern: /^director/i, placeholder: '[director]' },
];

export const SIGNATURE_NAME =
  /([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){1,4})(\s*,\s*)(Alcalde|Secretari[oa][^.,;]*|Director[^.,;]*)/g;

export const GREETING_NAME =
  /(Saluda a usted,\s*)([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){1,4})(\s*,)/g;
