import type { Source } from '@hif/contracts';
import type { ProcedureRoute } from '../../../src/services/case-file-agent/tools/deliver-report';
import { FICTIONAL_NOTICE } from './fake-legal-research';

export const ROUTE_BASIS_ID = 'ley_chile:9999999:art1';

export const FICTIONAL_ROUTE_SOURCES: Source[] = [
  {
    id: ROUTE_BASIS_ID,
    type: 'ley_chile',
    title: 'Norma ficticia, artículo 1',
    url: null,
    reference: 'art. 1',
    excerpt: `${FICTIONAL_NOTICE} Texto del artículo 1 de la norma ficticia.`,
    data_date: null,
    retrieved_at: '2026-12-05T22:00:00-03:00',
  },
];

export const FICTIONAL_ROUTE: ProcedureRoute = {
  template_id: 'fiscal_non_residential',
  steps: [
    {
      order: 1,
      title: 'Confirmar propiedad fiscal',
      requirement: 'El terreno debe estar inscrito a nombre del Fisco.',
      responsible: 'SEREMI de Bienes Nacionales',
      legal_term_days: null,
      legal_basis_source_ids: [ROUTE_BASIS_ID],
      status: 'unknown',
      evidence_source_ids: [],
    },
    {
      order: 2,
      title: 'Solicitar destinación al SERVIU',
      requirement: 'Debe existir decreto de destinación del terreno al SERVIU.',
      responsible: 'SERVIU',
      legal_term_days: null,
      legal_basis_source_ids: [],
      status: 'unknown',
      evidence_source_ids: [],
    },
  ],
};
