export const CROSS_CHECK_FIELDS = {
  rol: 'land.rol',
  zone: 'land.prc_zone.code',
  risks: 'land.risks',
} as const;

export const DECLARED_ROL_PATTERN =
  /\brol(?:\s+de\s+avaluo)?(?:\s+n[°º.]?)?\s*:?\s*(\d+\s*-\s*\d+)/;

export const DECLARED_ZONE_PATTERN = /zona\s+o\s+subzona[^:\n]*:\s*([^\n]+)/;

export const ZONE_WORD_PATTERN = /\bzona\b/g;

export const DOCUMENT_IDENTITY_ITEM_ID = 'emisor_fecha_numero';

export const DOCUMENT_IDENTITY_FIELDS = {
  issuer: 'document.issuer',
  date: 'document.date',
  number: 'document.number',
} as const;

export const DECLARED_ISSUER_PATTERN =
  /\b(direccion de obras municipales|seremi de vivienda y urbanismo)\b/;

export const DECLARED_DATE_PATTERN =
  /\bfecha(?:\s+de\s+emision)?\s*:?\s*(\d{1,2}\s+de\s+[a-z]+\s+de\s+\d{4}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/;

export const DECLARED_NUMBER_PATTERN = /(?:\bn[°º.]|\bnumero)\s*:?\s*(\d+\s*\/\s*\d{2,4})/;

export const FICTIONAL_MARKER_PATTERN = /\bficticio\b|\bde demostracion\b/;

export const CROSS_CHECK_RESULTS = {
  present: 'present',
  match: 'match',
  mismatch: 'mismatch',
  notDeclared: 'not_declared',
  noCaseValue: 'no_case_value',
  referenceOnly: 'reference_only',
} as const;

export const DOCUMENT_REVIEW_NOTES = {
  risksReference:
    'Solo referencia: land.risks viene de SENAPRED, SERVIU y Sernageomin, no de las áreas de riesgo del PRC que pide el certificado. No confirma ni descarta este elemento.',
} as const;
