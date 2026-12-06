import { describe, expect, it, vi } from 'vitest';
import { loadDemoLandIds } from '../../src/config/demo-cases';
import {
  CaseLandNotFoundError,
  createCaseLandLoader,
} from '../../src/services/case-documents/case-land';
import { CIP_LAND } from './fixtures/cip-land';

const SETTLEMENT_WITH_LAND = 'cnc2022-510994';
const SETTLEMENT_WITHOUT_LAND = 'cnc2022-510930';
const OTHER_SETTLEMENT = 'cnc2022-000000';

const loaderWith = (lands: unknown[]) => {
  const published = { lands: vi.fn(async () => lands as (typeof CIP_LAND)[]) };
  const landIds = new Map<string, string | null>([
    [SETTLEMENT_WITH_LAND, CIP_LAND.id],
    [SETTLEMENT_WITHOUT_LAND, null],
  ]);
  return { load: createCaseLandLoader({ published, landIds }), published };
};

describe('case land loader', () => {
  it('returns the configured land of the settlement', async () => {
    const { load } = loaderWith([CIP_LAND]);
    expect(await load(SETTLEMENT_WITH_LAND)).toEqual(CIP_LAND);
  });

  it('returns null without reading the published data when the case has no land', async () => {
    const { load, published } = loaderWith([CIP_LAND]);
    expect(await load(SETTLEMENT_WITHOUT_LAND)).toBeNull();
    expect(published.lands).not.toHaveBeenCalled();
  });

  it('returns null for a settlement outside the demo cases', async () => {
    const { load, published } = loaderWith([CIP_LAND]);
    expect(await load(OTHER_SETTLEMENT)).toBeNull();
    expect(published.lands).not.toHaveBeenCalled();
  });

  it('fails with a named error when the configured land is missing from the data', async () => {
    const { load } = loaderWith([{ ...CIP_LAND, id: 'otro-terreno' }]);
    await expect(load(SETTLEMENT_WITH_LAND)).rejects.toBeInstanceOf(CaseLandNotFoundError);
  });
});

describe('demo land ids', () => {
  it('maps each settlement to its land id or null', () => {
    const ids = loadDemoLandIds({
      cases: [
        { settlement_id: SETTLEMENT_WITH_LAND, land_id: CIP_LAND.id },
        { settlement_id: SETTLEMENT_WITHOUT_LAND, land_id: null },
      ],
    });
    expect(ids.get(SETTLEMENT_WITH_LAND)).toBe(CIP_LAND.id);
    expect(ids.get(SETTLEMENT_WITHOUT_LAND)).toBeNull();
    expect(ids.has(OTHER_SETTLEMENT)).toBe(false);
  });

  it('rejects a case with an empty land id', () => {
    expect(() =>
      loadDemoLandIds({ cases: [{ settlement_id: SETTLEMENT_WITH_LAND, land_id: '' }] }),
    ).toThrow();
  });
});
