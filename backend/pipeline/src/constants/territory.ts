export const PRIORITY_SETTLEMENTS = ['Manuel Bustos', 'Felipe Camiroaga', 'Reñaca Alto'] as const;

export const PRIORITY_COMMUNE = 'Viña del Mar';

export const LAND_COMMUNES: Record<string, { settlementCommune: string; siiCommune: string }> = {
  'VINA DEL MAR': { settlementCommune: 'Viña del Mar', siiCommune: 'VIÑA DEL MAR' },
  VALPARAÍSO: { settlementCommune: 'Valparaíso', siiCommune: 'VALPARAISO' },
};

export const EXCLUDED_LAND_CONDITION = 'RURAL';

export const ROL_PATTERN = /^\s*(\d+)-(\d+)\s*$/;

export const DEFAULT_MAX_NEW_SII_QUERIES = 70;
