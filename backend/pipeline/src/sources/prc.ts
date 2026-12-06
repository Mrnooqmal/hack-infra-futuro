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
  permittedUses: string;
  prohibitedUses: string;
  residentialAllowed: boolean | null;
}

interface PrcProperties {
  ZONA: string;
  Uso_Permit: string | null;
  Uso_Prohib: string | null;
}

export const PRC_VINA_SOURCE = 'prc_vina_del_mar';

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

const toZone = (p: PrcProperties): PrcZone => {
  const permittedUses = p.Uso_Permit ?? '';
  const prohibitedUses = p.Uso_Prohib ?? '';
  return {
    code: p.ZONA,
    permittedUses,
    prohibitedUses,
    residentialAllowed: residentialAllowed(permittedUses, prohibitedUses),
  };
};

export const loadPrcZones = (): IndexedGeometry<PrcZone>[] =>
  indexGeometries(
    readRawGeoJson<PrcProperties>(PRC_VINA_SOURCE).features.map((f) => ({
      value: toZone(f.properties),
      geometry: f.geometry,
    })),
  );
