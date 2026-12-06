export const REDACTION_ROLES = {
  claimant: '[reclamante]',
  defendant: '[demandado]',
  judge: '[ministro]',
  signatory: '[firmante]',
  draftingJudge: '[redactor]',
  rapporteur: '[relator]',
  recipient: '[destinatario]',
  attorney: '[abogado]',
  person: '[persona]',
  rut: '[rut]',
} as const;

export const CASE_TITLE_PARTY_SEPARATOR = /\s*\/\s*|\s+(?:con|contra)\s+/i;

export const PARTY_LIST_SEPARATOR = /\s*(?:;|,|\s+y\s+)\s*/i;

export const PARTY_NOISE = /\b(?:y\s+)?otros?\b|\bOTRAS?\b/gi;

export const INSTITUTION_MARKERS = [
  'fisco',
  'municipalidad',
  'serviu',
  'servicio',
  'ministerio',
  'secretaria',
  'secretaría',
  'subsecretaria',
  'subsecretaría',
  'tesoreria',
  'tesorería',
  'consejo',
  'contraloria',
  'contraloría',
  'gobierno',
  'intendencia',
  'delegacion',
  'delegación',
  'corporacion',
  'corporación',
  'empresa',
  'sociedad',
  'universidad',
  'inmobiliaria',
  'constructora',
  'comite',
  'comité',
  'junta de vecinos',
  'bienes nacionales',
  'vivienda y urbanismo',
  's.a.',
  'spa',
  'ltda',
  'limitada',
  'inversiones',
  'agricola',
  'agrícola',
  'educacional',
  'fundacion',
  'fundación',
  'banco',
  'cooperativa',
  'asociacion',
  'asociación',
  'presidencial',
  'regional',
] as const;

export const MIN_REDACTED_NAME_LENGTH = 2;

export const MIN_NAME_TOKEN_LENGTH = 3;

export const NAME_CONNECTORS = ['de', 'del', 'la', 'las', 'los', 'y', 'san', 'van', 'von'] as const;

export const RUT_PATTERN = /\b\d{1,2}\.?\d{3}\.?\d{3}\s*-\s*[\dkK]\b/g;

export const CAPITALIZED_RUN_PATTERN =
  /\p{Lu}[\p{L}'-]*(?:[ \t]+(?:(?:de|del|la|las|los|y)[ \t]+)*\p{Lu}[\p{L}'-]*)*/gu;

export const HONORIFIC_NAME_PATTERN =
  /(?<![\p{L}])([Dd]on|[Dd]oña|DON|DOÑA|[Ss]eñora?|SEÑORA?|[Ss]ra?\.|[Aa]bogad[oa]|ABOGAD[OA])\s+\p{Lu}[\p{L}'-]*(?:[ \t]+(?:(?:de|del|la|las|los|y)[ \t]+)*\p{Lu}[\p{L}'-]*)*/gu;
