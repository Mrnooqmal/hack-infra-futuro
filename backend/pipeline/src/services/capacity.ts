const SQUARE_METERS_PER_HECTARE = 10_000;

export const estimatedCapacityHouseholds = (
  maxDensityVivHa: number | null,
  areaM2: number,
): number | null =>
  maxDensityVivHa === null
    ? null
    : Math.floor(maxDensityVivHa * (areaM2 / SQUARE_METERS_PER_HECTARE));
