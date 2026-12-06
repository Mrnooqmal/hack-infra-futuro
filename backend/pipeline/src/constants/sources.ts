export const SOURCES_OUTPUT = ['processed', 'sources.json'] as const;
export const SETTLEMENTS_OUTPUT = ['processed', 'settlements.geojson'] as const;

export const MISSING_DATA_SOURCE_ID = 'manual:dato-faltante';
export const MISSING_DATA_TITLE = 'Dato faltante: no hay capa disponible para este riesgo';

export const TSUNAMI_SOURCE_ID = 'senapred:tsunami';

export const UNAVAILABLE_RISK_TYPES = ['flood', 'landslide', 'wildfire'] as const;

export const LANDS_OUTPUT = ['processed', 'lands.geojson'] as const;

export const SII_VACANT_DESTINATION = 'SITIO ERIAZO';
export const SII_SOURCE_TITLE_PREFIX = 'SII Mapas (vía Croma), rol';
export const SII_PENDING_NOTE = 'Rol aún no consultado en SII Mapas (T16).';
export const SII_NOT_FOUND_NOTE = 'SII Mapas no encontró el rol.';
export const EQUIPMENT_ADDRESS = /EQUIP/i;
export const EQUIPMENT_ADDRESS_NOTE =
  'La dirección del SII menciona equipamiento: revisar el destino real del terreno antes de usarlo.';
