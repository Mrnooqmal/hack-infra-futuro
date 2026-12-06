import type { DocumentReview } from '@hif/contracts';

const OGUC_SOURCE = 'uploaded_document:oguc-art1.4.4';

const CIP_PATTERN = /cip|informaciones[-_ ]previas/i;
const BBNN_PATTERN = /bienes[-_ ]nacionales|bbnn|calificaci/i;
const DOMINIO_PATTERN = /dominio/i;
const BBNN_SOURCE = 'ley_chile:1176603:art14';

const cipReview = (reviewedAt: string): DocumentReview => ({
  checklist_id: 'cip',
  title: 'Certificado de informaciones previas',
  step_ids: ['confirm_residential_use', 'confirm_current_land_use'],
  verdict: 'meets_with_observations',
  items: [
    {
      id: 'emisor_fecha_numero',
      requirement: 'Emitido por la DOM, fechado y numerado correlativamente',
      expected: null,
      found: 'DOM Viña del Mar, N 0000 (ficticio)',
      result: 'ok',
      source_id: OGUC_SOURCE,
    },
    {
      id: 'rol',
      requirement: 'Número de rol de avalúo que identifica la propiedad',
      expected: '2223-21',
      found: '2223-21',
      result: 'ok',
      source_id: OGUC_SOURCE,
    },
    {
      id: 'zona_prc',
      requirement: 'Zona o subzona del Plan Regulador Comunal en que se emplaza el predio',
      expected: 'V7',
      found: 'V 7',
      result: 'ok',
      source_id: OGUC_SOURCE,
    },
    {
      id: 'usos_de_suelo',
      requirement: 'Usos de suelo permitidos en la zona, incluido el uso residencial',
      expected: true,
      found: true,
      result: 'ok',
      source_id: OGUC_SOURCE,
    },
    {
      id: 'densidad',
      requirement: 'Densidad máxima de la zona',
      expected: 1734,
      found: 1734,
      result: 'ok',
      source_id: OGUC_SOURCE,
    },
    {
      id: 'riesgo',
      requirement:
        'Áreas de riesgo o de protección del instrumento de planificación territorial que afectan al predio',
      expected: null,
      found: null,
      result: 'missing',
      source_id: OGUC_SOURCE,
    },
  ],
  reviewed_at: reviewedAt,
});

const bienesNacionalesReview = (reviewedAt: string): DocumentReview => ({
  checklist_id: 'bienes_nacionales',
  title: 'Ficha o calificación del inmueble fiscal de Bienes Nacionales',
  step_ids: ['confirm_fiscal_ownership'],
  verdict: 'meets',
  items: [
    {
      id: 'rol',
      requirement: 'Rol de avalúo del inmueble fiscal',
      expected: '2223-21',
      found: '2223-21',
      result: 'ok',
      source_id: BBNN_SOURCE,
    },
    {
      id: 'calificacion',
      requirement: 'Calificación del inmueble como apto para vivienda social',
      expected: true,
      found: true,
      result: 'ok',
      source_id: BBNN_SOURCE,
    },
  ],
  reviewed_at: reviewedAt,
});

const dominioReview = (reviewedAt: string): DocumentReview => ({
  checklist_id: 'dominio_vigente',
  title: 'Certificado de dominio vigente',
  step_ids: ['confirm_fiscal_ownership', 'title_study'],
  verdict: 'meets_with_observations',
  items: [
    {
      id: 'rol',
      requirement: 'Rol de avalúo de la propiedad inscrita',
      expected: '2223-21',
      found: '2223-21',
      result: 'ok',
      source_id: null,
    },
    {
      id: 'titular',
      requirement: 'Titular del dominio: Fisco de Chile',
      expected: 'Fisco de Chile',
      found: 'Fisco de Chile',
      result: 'ok',
      source_id: null,
    },
    {
      id: 'fecha_emision',
      requirement: 'Fecha de emisión del certificado',
      expected: null,
      found: null,
      result: 'not_checked',
      source_id: null,
    },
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

const MOCK_REVIEWS: [RegExp, (reviewedAt: string) => DocumentReview][] = [
  [CIP_PATTERN, cipReview],
  [BBNN_PATTERN, bienesNacionalesReview],
  [DOMINIO_PATTERN, dominioReview],
];

export const mockReviewFor = (fileName: string | null | undefined, reviewedAt: string) => {
  const match = fileName ? MOCK_REVIEWS.find(([pattern]) => pattern.test(fileName)) : undefined;
  return match ? match[1](reviewedAt) : unidentifiedReview(reviewedAt);
};
