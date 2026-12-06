export const PRIORITY_SETTLEMENTS = ['Manuel Bustos', 'Felipe Camiroaga', 'Reñaca Alto'] as const;

export const PRIORITY_COMMUNE = 'Viña del Mar';

export const COMMUNE_CODES: Record<string, string> = {
  'Viña del Mar': '05109',
  Valparaíso: '05101',
};

export const LAND_COMMUNES: Record<
  string,
  { settlementCommune: string; siiCommune: string; communeCode: string }
> = {
  'VINA DEL MAR': {
    settlementCommune: 'Viña del Mar',
    siiCommune: 'VIÑA DEL MAR',
    communeCode: '05109',
  },
  VALPARAÍSO: { settlementCommune: 'Valparaíso', siiCommune: 'VALPARAISO', communeCode: '05101' },
};

export const EXCLUDED_LAND_CONDITION = 'RURAL';

export const ROL_PATTERN = /^\s*(\d+)-(\d+)\s*$/;

export const DEFAULT_MAX_NEW_SII_QUERIES = 70;

export const MIN_OVERLAP_M2 = 50;
