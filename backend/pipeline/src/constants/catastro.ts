export const CATASTRO_2026_FISCAL = 'FISCAL';
export const CATASTRO_2026_RADICATION = /^RAD/i;
export const catastro2026SourceId = (folio: number): string => `minvu_catastro:cnc2026-${folio}`;
