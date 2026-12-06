import { readFileSync } from 'node:fs';
import { configPath } from '../constants/paths.ts';

const SQUARE_METERS_PER_HECTARE = 10_000;

interface RulesCapacity {
  capacity: { persons_per_household: number };
}

export const personsPerHousehold = (): number =>
  (JSON.parse(readFileSync(configPath('rules.json'), 'utf-8')) as RulesCapacity).capacity
    .persons_per_household;

export const estimatedCapacityHouseholds = (
  maxDensityHabHa: number | null,
  areaM2: number,
  persons: number,
): number | null =>
  maxDensityHabHa === null
    ? null
    : Math.floor((maxDensityHabHa * (areaM2 / SQUARE_METERS_PER_HECTARE)) / persons);
