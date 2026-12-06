import {
  PRC_MISSING_TEXT,
  PRC_RESIDENTIAL_CARETAKER_ONLY,
  PRC_RESIDENTIAL_PERMITTED,
  PRC_RESIDENTIAL_PROHIBITED,
} from '../constants/prc.ts';
import { indexGeometries, type IndexedGeometry } from '../geo/overlap.ts';
import { readRawGeoJson } from './raw-files.ts';

export interface PrcZone {
  code: string;
  sector: string;
  sourceKey: string;
  permittedUses: string;
  prohibitedUses: string;
  residentialAllowed: boolean | null;
}

export interface PrcProperties {
  ZONA: string;
  SECTOR: string | null;
  Uso_Permit: string | null;
  Uso_Prohib: string | null;
}

export const PRC_VINA_SOURCE = 'prc_vina_del_mar';
export const PRC_VINA_COMMUNE_CODE = '05109';

export const residentialAllowed = (permitted: string, prohibited: string): boolean | null => {
  if (PRC_MISSING_TEXT.test(permitted)) {
    return null;
  }
  if (PRC_RESIDENTIAL_PROHIBITED.test(prohibited)) {
    return false;
  }
  return (
    PRC_RESIDENTIAL_PERMITTED.test(permitted) && !PRC_RESIDENTIAL_CARETAKER_ONLY.test(permitted)
  );
};

const usesText = (p: PrcProperties): string => `${p.Uso_Permit ?? ''}|${p.Uso_Prohib ?? ''}`;

export const sectorSlug = (sector: string): string =>
  sector
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const ambiguousCodes = (zones: PrcProperties[]): Set<string> => {
  const texts = new Map<string, Set<string>>();
  zones.forEach((z) => texts.set(z.ZONA, (texts.get(z.ZONA) ?? new Set()).add(usesText(z))));
  return new Set([...texts].filter(([, set]) => set.size > 1).map(([code]) => code));
};

const toZone = (p: PrcProperties, ambiguous: Set<string>): PrcZone => {
  const permittedUses = p.Uso_Permit ?? '';
  const prohibitedUses = p.Uso_Prohib ?? '';
  const sector = p.SECTOR ?? '';
  return {
    code: p.ZONA,
    sector,
    sourceKey: ambiguous.has(p.ZONA) ? `${p.ZONA}.${sectorSlug(sector)}` : p.ZONA,
    permittedUses,
    prohibitedUses,
    residentialAllowed: residentialAllowed(permittedUses, prohibitedUses),
  };
};

export const loadPrcZones = (): IndexedGeometry<PrcZone>[] => {
  const features = readRawGeoJson<PrcProperties>(PRC_VINA_SOURCE).features;
  const ambiguous = ambiguousCodes(features.map((f) => f.properties));
  return indexGeometries(
    features.map((f) => ({ value: toZone(f.properties, ambiguous), geometry: f.geometry })),
  );
};
