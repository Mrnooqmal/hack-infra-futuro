import type { DocumentReview, DocumentReviewItem } from '@hif/contracts';

type Value = DocumentReviewItem['expected'];
type MockItem = [id: string, requirement: string, expected?: Value, found?: Value];

type MockChecklist = {
  id: string;
  pattern: RegExp;
  title: string;
  stepIds: string[];
  code: MockItem[];
  person: MockItem[];
};

const ROL: MockItem = ['rol', 'Número de rol de avalúo del predio', '2223-21', '2223-21'];
const COMMUNE: MockItem = [
  'comuna',
  'Comuna en que se ubica el inmueble',
  'Viña del Mar',
  'Viña del Mar',
];

const MOCK_CHECKLISTS: MockChecklist[] = [
  {
    id: 'cip',
    pattern: /cip|informaciones[-_ ]previas/i,
    title: 'Certificado de informaciones previas',
    stepIds: ['confirm_residential_use', 'confirm_current_land_use'],
    code: [
      ['emisor_fecha_numero', 'Emitido por la DOM, fechado y numerado', null, 'DOM, N 0000/2026'],
      ROL,
      ['zona_prc', 'Zona o subzona del Plan Regulador Comunal', 'V7', 'V7'],
      ['usos_de_suelo', 'Uso residencial permitido en la zona', true, true],
      ['densidad', 'Densidad máxima de la zona (hab/ha)', 1734, 1734],
    ],
    person: [
      ['subdivision_minima', 'Superficie de subdivisión predial mínima'],
      ['riesgo', 'Áreas de riesgo o de protección que afectan al predio'],
      ['utilidad_publica', 'Declaración de utilidad pública, si existe'],
    ],
  },
  {
    id: 'dominio_vigente',
    pattern: /dominio/i,
    title: 'Certificado de dominio vigente',
    stepIds: ['confirm_fiscal_ownership', 'title_study'],
    code: [ROL, COMMUNE],
    person: [
      ['inscripcion', 'Inscripción con fojas, número y año'],
      ['titular', 'Titular del dominio: Fisco de Chile'],
      ['vigencia', 'Inscripción vigente a la fecha de emisión'],
    ],
  },
  {
    id: 'bienes_nacionales',
    pattern: /bienes[-_ ]nacionales|bbnn|calificaci/i,
    title: 'Ficha o calificación del inmueble fiscal de Bienes Nacionales',
    stepIds: ['confirm_fiscal_ownership'],
    code: [ROL, COMMUNE, ['superficie', 'Superficie del inmueble (m²)', 1567, 1567]],
    person: [
      ['inmueble_fiscal', 'Inmueble fiscal administrado por Bienes Nacionales'],
      ['apto_vivienda_social', 'Calificado apto para vivienda social'],
    ],
  },
  {
    id: 'factibilidad_sanitaria',
    pattern: /factibilidad|sanitari/i,
    title: 'Certificado de factibilidad de agua potable y alcantarillado',
    stepIds: ['sanitary_feasibility'],
    code: [ROL, ['viviendas_cubiertas', 'Viviendas cubiertas por la factibilidad', 68, 68]],
    person: [
      ['agua_potable', 'Factibilidad del servicio de agua potable'],
      ['alcantarillado', 'Factibilidad del servicio de alcantarillado'],
    ],
  },
  {
    id: 'permiso_edificacion',
    pattern: /permiso/i,
    title: 'Permiso de edificación',
    stepIds: ['building_permit', 'stay_building_permit'],
    code: [ROL, ['zona_prc', 'Zona del Plan Regulador Comunal', 'V7', 'V7']],
    person: [
      ['cip_base', 'CIP vigente que sirvió de base'],
      ['factibilidad_base', 'Factibilidad sanitaria presentada'],
    ],
  },
];

const toItem = (
  [id, requirement, expected = null, found = null]: MockItem,
  check: 'code' | 'person',
): DocumentReviewItem => ({
  id,
  requirement,
  expected,
  found,
  result: check === 'code' ? 'ok' : 'not_checked',
  check,
  source_id: null,
});

const reviewOf = (checklist: MockChecklist, reviewedAt: string): DocumentReview => ({
  checklist_id: checklist.id,
  title: checklist.title,
  step_ids: checklist.stepIds,
  verdict: 'meets',
  items: [
    ...checklist.code.map((item) => toItem(item, 'code')),
    ...checklist.person.map((item) => toItem(item, 'person')),
  ],
  reviewed_at: reviewedAt,
});

const unidentifiedReview = (reviewedAt: string): DocumentReview => ({
  checklist_id: null,
  title: null,
  step_ids: [],
  verdict: 'unidentified',
  items: [],
  reviewed_at: reviewedAt,
});

const OTHER_ROL_PATTERN = /otro[-_ ]rol/i;
const OTHER_ROL = '2184-21';

const withOtherRol = (review: DocumentReview): DocumentReview => ({
  ...review,
  verdict: 'does_not_meet',
  items: review.items.map((item) =>
    item.id === 'rol' ? { ...item, found: OTHER_ROL, result: 'mismatch' } : item,
  ),
});

export const mockReviewFor = (fileName: string | null | undefined, reviewedAt: string) => {
  const checklist = fileName
    ? MOCK_CHECKLISTS.find((item) => item.pattern.test(fileName))
    : undefined;
  if (!checklist) return unidentifiedReview(reviewedAt);
  const review = reviewOf(checklist, reviewedAt);
  return fileName && OTHER_ROL_PATTERN.test(fileName) ? withOtherRol(review) : review;
};
