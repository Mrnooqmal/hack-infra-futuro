import type { DocumentReview } from '@hif/contracts';

const OGUC_SOURCE = 'uploaded_document:oguc-art1.4.4';

const CIP_PATTERN = /cip|informaciones[-_ ]previas/i;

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

const unidentifiedReview = (reviewedAt: string): DocumentReview => ({
  checklist_id: null,
  title: null,
  step_ids: [],
  verdict: 'unidentified',
  items: [],
  reviewed_at: reviewedAt,
});

export const mockReviewFor = (fileName: string | null | undefined, reviewedAt: string) =>
  fileName && CIP_PATTERN.test(fileName) ? cipReview(reviewedAt) : unidentifiedReview(reviewedAt);
