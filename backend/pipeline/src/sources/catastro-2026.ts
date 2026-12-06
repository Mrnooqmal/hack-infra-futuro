import { readFileSync } from 'node:fs';
import { rawFilePath } from './raw-files.ts';

export interface Catastro2026Record {
  FOLIO: number;
  NOM: string;
  COM: string;
  EST: string | null;
  HOGARESCAT: number | null;
  ESTRATEGIA: string | null;
  PROPIEDADD: string | null;
}

export const CATASTRO_2026_SOURCE = 'minvu_catastro_2026';

export const loadCatastro2026 = (): Map<number, Catastro2026Record> => {
  const raw = JSON.parse(readFileSync(rawFilePath(CATASTRO_2026_SOURCE), 'utf-8')) as {
    features: { attributes: Catastro2026Record }[];
  };
  return new Map(raw.features.map((f) => [Number(f.attributes.FOLIO), f.attributes]));
};
