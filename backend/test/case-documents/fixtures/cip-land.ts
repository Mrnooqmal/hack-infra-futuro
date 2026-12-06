import type { Land } from '@hif/contracts';

export const CIP_LAND: Land = {
  id: '05109-2223-21',
  rol: '2223-21',
  commune: 'Viña del Mar',
  area_m2: 1567,
  vacant: { value: true, source_id: 'sii_mapas:05109-2223-21' },
  prc_zone: {
    code: 'V7',
    residential_allowed: true,
    max_density_hab_ha: 1734,
    source_id: 'prc:05109:V7',
  },
  risks: [{ type: 'wildfire', level: 'medium', source_id: 'web:serviu-riesgo-incendios-amv' }],
  services: {},
  legal_evidence: [],
  source_ids: ['bienes_nacionales:05109-2223-21'],
};
