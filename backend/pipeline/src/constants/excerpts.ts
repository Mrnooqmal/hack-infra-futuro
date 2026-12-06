export const EXCERPT_TEMPLATES = {
  catastro:
    'Campamento {name}, {commune}: {households} hogares en el Catastro Nacional de Campamentos 2022 del MINVU (ingreso {entry}). Superficie de su polígono: {area} m2, calculada como área geodésica.',
  catastro2026:
    'Catastro Nacional de Campamentos 2026, MINVU: campamento {name}, {commune}; estado {status}; estrategia {strategy}; propiedad del suelo {ownership}; {households} hogares catastrados.',
  missingIn2026: ' No aparece en el Catastro Nacional de Campamentos 2026 del MINVU.',
  fiscalLand:
    'Inmueble fiscal administrado por el Ministerio de Bienes Nacionales: rol {rol}, comuna {commune}, condición {condition}{duplicates}.',
  fiscalDuplicates: ', {count} registros con el mismo rol unidos en un terreno',
  sii: 'SII Mapas, rol {rol}: destino {destination}; dirección {address}; avalúo fiscal total ${appraisal}.',
  prc: 'Zona {zone} del Plan Regulador Comunal, sector {sector}. Usos permitidos: {permitted} Usos prohibidos: {prohibited}',
  missingData:
    'No hay una capa pública disponible para este dato en la comuna; el valor queda como desconocido.',
} as const;

export const UNKNOWN_TEXT = 'sin dato';
