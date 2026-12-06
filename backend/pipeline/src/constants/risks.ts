import type { Risk } from '../types/settlement.ts';

type RiskLevel = Risk['level'];

export const RISK_SHARE_THRESHOLD = 0.2;

export const LEVEL_ORDER: RiskLevel[] = ['none', 'low', 'medium', 'high'];

export const WILDFIRE_SOURCE = 'serviu_wildfire_risk_amv';
export const WILDFIRE_SOURCE_ID = 'web:serviu-riesgo-incendios-amv';
export const WILDFIRE_LEVEL_FIELD = 'RIESGO';
export const WILDFIRE_LEVELS: Record<string, RiskLevel> = {
  BAJO: 'low',
  MEDIO: 'medium',
  ALTO: 'high',
};

export const LANDSLIDE_SOURCE = 'sernageomin_landslide_valparaiso';
export const LANDSLIDE_SOURCE_ID = 'web:sernageomin-remociones-2005';
export const LANDSLIDE_LEVEL_FIELD = 'Peligro';
export const LANDSLIDE_LEVELS: Record<string, RiskLevel> = {
  Alto: 'high',
  'Moderado a Alto': 'medium',
  Moderado: 'medium',
};
export const LANDSLIDE_LEVEL_WITHOUT_HAZARD: RiskLevel = 'low';
