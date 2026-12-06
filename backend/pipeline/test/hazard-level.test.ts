import type { Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import { indexGeometries } from '../src/geo/overlap.ts';
import { hazardLevel } from '../src/services/hazard-level.ts';
import type { HazardLayer } from '../src/sources/hazards.ts';

const square = (x0: number, y0: number, size: number): Polygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [x0, y0],
      [x0 + size, y0],
      [x0 + size, y0 + size],
      [x0, y0 + size],
      [x0, y0],
    ],
  ],
});

const site = square(-71.5, -33.0, 0.01);

const layerWith = (
  parts: { value: 'low' | 'medium' | 'high'; geometry: Polygon }[],
  coverage: HazardLayer['coverage'] = null,
): HazardLayer => ({ index: indexGeometries(parts), coverage });

describe('hazardLevel', () => {
  it('picks the highest level that covers at least 20% of the site', () => {
    const layer = layerWith([
      { value: 'medium', geometry: square(-71.5, -33.0, 0.01) },
      { value: 'high', geometry: square(-71.5, -33.0, 0.005) },
    ]);
    expect(hazardLevel(site, layer, 'low')).toBe('high');
  });

  it('ignores a high level that covers less than 20%', () => {
    const layer = layerWith([
      { value: 'medium', geometry: square(-71.5, -33.0, 0.01) },
      { value: 'high', geometry: square(-71.5, -33.0, 0.002) },
    ]);
    expect(hazardLevel(site, layer, 'low')).toBe('medium');
  });

  it('returns the level without hazard when nothing overlaps inside the coverage', () => {
    const layer = layerWith(
      [{ value: 'high', geometry: square(-71.0, -33.0, 0.01) }],
      [-72, -34, -71, -32],
    );
    expect(hazardLevel(site, layer, 'low')).toBe('low');
  });

  it('returns unknown outside the study coverage', () => {
    const layer = layerWith([], [-70, -34, -69, -32]);
    expect(hazardLevel(site, layer, 'low')).toBe('unknown');
  });
});
