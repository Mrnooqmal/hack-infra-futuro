import { LAND_COMMUNES, PRIORITY_COMMUNE, PRIORITY_SETTLEMENTS } from '../constants/territory.ts';
import { metersBetween } from '../geo/web-mercator.ts';
import type { RawFiscalLand } from '../sources/fiscal-lands.ts';
import type { RawSettlement } from '../sources/settlements.ts';

export interface PrioritizedLand extends RawFiscalLand {
  campamento_mas_cercano: string;
  distancia_m: number;
  dist_prioritario_m: number;
}

const PRIORITY_LAND_COMMUNE = 'VINA DEL MAR';

const prioritySettlements = (settlements: RawSettlement[]): RawSettlement[] =>
  settlements.filter(
    (s) =>
      (PRIORITY_SETTLEMENTS as readonly string[]).includes(s.name) &&
      s.commune === PRIORITY_COMMUNE,
  );

const sameCommune = (land: RawFiscalLand, settlements: RawSettlement[]): RawSettlement[] => {
  const commune = LAND_COMMUNES[land.comuna_bn]?.settlementCommune;
  const matches = settlements.filter((s) => s.commune === commune);
  return matches.length > 0 ? matches : settlements;
};

const nearest = (land: RawFiscalLand, settlements: RawSettlement[]): RawSettlement =>
  settlements.reduce((best, s) =>
    metersBetween(s.center, land.centro) < metersBetween(best.center, land.centro) ? s : best,
  );

const annotate = (
  land: RawFiscalLand,
  settlements: RawSettlement[],
  priority: RawSettlement[],
): PrioritizedLand => {
  const closest = nearest(land, sameCommune(land, settlements));
  return {
    ...land,
    campamento_mas_cercano: closest.name,
    distancia_m: Math.round(metersBetween(closest.center, land.centro)),
    dist_prioritario_m: Math.round(
      Math.min(...priority.map((s) => metersBetween(s.center, land.centro))),
    ),
  };
};

const sortKey = (land: PrioritizedLand): [number, number] => [
  land.comuna_bn === PRIORITY_LAND_COMMUNE ? 0 : 1,
  land.comuna_bn === PRIORITY_LAND_COMMUNE ? land.dist_prioritario_m : land.distancia_m,
];

const compareLands = (a: PrioritizedLand, b: PrioritizedLand): number => {
  const [groupA, distanceA] = sortKey(a);
  const [groupB, distanceB] = sortKey(b);
  return groupA - groupB || distanceA - distanceB;
};

export const prioritizeLands = (
  lands: RawFiscalLand[],
  settlements: RawSettlement[],
): PrioritizedLand[] => {
  const priority = prioritySettlements(settlements);
  return lands.map((land) => annotate(land, settlements, priority)).sort(compareLands);
};
