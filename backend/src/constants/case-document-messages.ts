import { EXTRACTION_ERROR_CODES, GENERIC_EXTRACTION_ERROR_CODE } from './case-documents';

export type ExtractionErrorCode =
  (typeof EXTRACTION_ERROR_CODES)[keyof typeof EXTRACTION_ERROR_CODES];

export const EXTRACTION_ERROR_MESSAGES: Record<ExtractionErrorCode, string> = {
  [EXTRACTION_ERROR_CODES.tooLarge]: 'El documento supera el tamaño máximo permitido.',
  [EXTRACTION_ERROR_CODES.unsupportedType]:
    'El tipo de documento no es compatible. Sube un PDF, un Word, un texto o un Markdown.',
  [EXTRACTION_ERROR_CODES.tooManyPages]:
    'El PDF tiene más páginas de las que se pueden leer. Sube una versión más corta.',
  [EXTRACTION_ERROR_CODES.empty]:
    'No encontramos texto en el documento. Revisa el archivo y vuelve a subirlo.',
};

export const GENERIC_EXTRACTION_ERROR = {
  code: GENERIC_EXTRACTION_ERROR_CODE,
  message: 'No pudimos leer el documento. Vuelve a subirlo en unos minutos.',
} as const;
