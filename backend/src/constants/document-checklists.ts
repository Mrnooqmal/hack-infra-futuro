export const CROSS_CHECK_FIELDS = {
  rol: 'land.rol',
  zone: 'land.prc_zone.code',
  risks: 'land.risks',
  commune: 'land.commune',
  area: 'land.area_m2',
  residential: 'land.prc_zone.residential_allowed',
  density: 'land.prc_zone.max_density_hab_ha',
  capacity: 'land.estimated_capacity_households',
} as const;

export const DECLARED_ROL_PATTERN =
  /\brol(?:\s+de\s+avaluo)?(?:\s+n[°º.]?)?\s*:?\s*(\d+\s*-\s*\d+)/;

export const DECLARED_ZONE_PATTERN = /zona\s+o\s+subzona[^:\n]*:\s*([^\n]+)/;

export const ZONE_WORD_PATTERN = /\bzona\b/g;

export const DECLARED_COMMUNE_PATTERN = /\bcomuna\s*:\s*([^\n.;,]+)/;

export const DECLARED_AREA_PATTERN =
  /\bsuperficie(?![^:\n]*\bminima\b)[^:\n]*:\s*(\d[\d.]*(?:,\d+)?)\s*m\s*(?:2|²)/;

export const DECLARED_RESIDENTIAL_PATTERN =
  /(?:\busos?\s+de\s+suelo\s+permitidos?|\bdestino\s+de\s+la\s+edificacion)[^:\n]*:\s*([^\n]+)/;

export const RESIDENTIAL_USE_PATTERN = /\b(?:residencial|vivienda)/;

export const PROHIBITED_USES_PATTERN = /\busos?\s+prohibidos?/;

export const DECLARED_DENSITY_PATTERN = /(\d[\d.]*(?:,\d+)?)\s*hab\s*\/\s*ha\b/;

export const DECLARED_CAPACITY_PATTERN = /(\d[\d.]*)\s+viviendas\b/;

export const AREA_TOLERANCE_RATIO = 0.01;

export const DENSITY_TOLERANCE_RATIO = 0.01;

export const LAND_AREA_SOURCE_PREFIX = 'bienes_nacionales:';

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
