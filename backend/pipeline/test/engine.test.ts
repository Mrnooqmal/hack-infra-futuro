import { existsSync, readFileSync } from 'node:fs';
import type { Land, Settlement } from '@hif/contracts';
import type { FeatureCollection, Geometry } from 'geojson';
import { describe, expect, it } from 'vitest';
import { COMMUNE_SUMMARY_OUTPUT, EVALUATIONS_OUTPUT } from '../src/constants/engine.ts';
import { dataPath } from '../src/constants/paths.ts';
import { LANDS_OUTPUT, SETTLEMENTS_OUTPUT, SOURCES_OUTPUT } from '../src/constants/sources.ts';
import { contractErrors } from '../src/schemas/contracts.ts';
import { computeCoverage } from '../src/services/coverage.ts';
import {
  placeFeature,
  type EngineInput,
  type PlacedLand,
  type PlacedSettlement,
} from '../src/services/evaluation-engine.ts';
import { runEngine } from '../src/services/run-engine.ts';
import {
  capacityFitNormalized,
  linearScore,
  riskLevels,
  riskNormalized,
} from '../src/services/scoring.ts';
import { missingSourceIds } from '../src/services/source-check.ts';
import { loadRules, validateRules } from '../src/sources/rules.ts';
import type { Candidate, RiskLevel } from '../src/types/engine.ts';
import type { SourceRecord } from '../src/types/settlement.ts';

const rules = loadRules();
const GENERATED_AT = '2026-12-06T00:00:00-03:00';
const METERS_PER_DEGREE = 111_000;

const pointAt = (meters: number): Geometry => ({
  type: 'Point',
  coordinates: [-71.5, -33 + meters / METERS_PER_DEGREE],
});

const risks = (levels: Partial<Record<'tsunami' | 'landslide' | 'wildfire', RiskLevel>>) =>
  Object.entries(levels).map(([type, level]) => ({
    type: type as 'tsunami' | 'landslide' | 'wildfire',
    level,
    source_id: `test:${type}`,
  }));

const makeSettlement = (overrides: Partial<Settlement> = {}, meters = 0): PlacedSettlement =>
  placeFeature(pointAt(meters), {
    id: 'cnc2022-1',
    name: 'Test',
    commune: 'Viña del Mar',
    households: 100,
    land_ownership: 'unknown',
    risks: risks({ tsunami: 'none', landslide: 'low', wildfire: 'low' }),
    eviction_rulings: [],
    policy_status: 'unknown',
    source_ids: ['minvu_catastro:cnc2022-1'],
    prc_zone: { code: 'V7', residential_allowed: true, source_id: 'prc:05109:V7' },
    ...overrides,
  } as Settlement);

const makeLand = (overrides: Partial<Land> = {}, meters = 300): PlacedLand =>
  placeFeature(pointAt(meters), {
    id: '05109-1-1',
    rol: '1-1',
    commune: 'Viña del Mar',
    area_m2: 1000,
    vacant: { value: true, source_id: 'sii_mapas:05109-1-1' },
    prc_zone: { code: 'V7', residential_allowed: true, source_id: 'prc:05109:V7' },
    estimated_capacity_households: 50,
    risks: risks({ tsunami: 'none', landslide: 'low', wildfire: 'low' }),
    services: {},
    legal_evidence: [],
    source_ids: ['bienes_nacionales:05109-1-1'],
    ...overrides,
  } as Land);

const run = (settlements: PlacedSettlement[], lands: PlacedLand[]) =>
  runEngine({ settlements, lands, rules, generatedAt: GENERATED_AT } satisfies EngineInput);

const candidateOf = (settlement: PlacedSettlement, land: PlacedLand): Candidate => {
  const candidate = run([settlement], [land]).evaluations[0]?.candidates[0];
  if (!candidate) {
    throw new Error('Candidate expected');
  }
  return candidate;
};

describe('profiles', () => {
  it.each(Object.keys(rules.profiles))('weights of %s sum to 1', (name) => {
    const weights: Record<string, number> = rules.profiles[name]?.weights ?? {};
    const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
    expect(total).toBeCloseTo(1, 10);
    expect(Object.keys(weights).sort()).toEqual([...rules.weights_editable].sort());
  });
});

describe('scoring', () => {
  it('scores distance linearly between the configured limits', () => {
    const { full_points_until: full, zero_points_at: zero } = rules.distance_scoring_m;
    expect(linearScore(full, rules.distance_scoring_m)).toBe(1);
    expect(linearScore(zero, rules.distance_scoring_m)).toBe(0);
    expect(linearScore((full + zero) / 2, rules.distance_scoring_m)).toBeCloseTo(0.5, 10);
  });

  it('uses the worst known risk level', () => {
    const levels = riskLevels(
      risks({ tsunami: 'none', landslide: 'medium', wildfire: 'low' }),
      rules,
    );
    expect(riskNormalized(levels, rules)).toBe(rules.risk_scores.medium);
  });

  it('ignores unknown threats and falls back to the unknown score when none is known', () => {
    const partial = riskLevels(risks({ tsunami: 'low', landslide: 'unknown' }), rules);
    expect(riskNormalized(partial, rules)).toBe(rules.risk_scores.low);
    const none = riskLevels(risks({ landslide: 'unknown' }), rules);
    expect(riskNormalized(none, rules)).toBe(rules.risk_scores.unknown);
  });

  it('caps capacity fit at 1 and gives 0 without capacity', () => {
    expect(capacityFitNormalized(50, 100)).toBe(0.5);
    expect(capacityFitNormalized(500, 100)).toBe(1);
    expect(capacityFitNormalized(null, 100)).toBe(0);
  });
});

describe('recommendation', () => {
  const recommendationOf = (settlement: PlacedSettlement) =>
    run([settlement], []).evaluations[0]?.recommendation;

  it('relocates when tsunami risk is high', () => {
    const risky = makeSettlement({ risks: risks({ tsunami: 'high' }) });
    expect(recommendationOf(risky)).toBe('relocate');
  });

  it('relocates when landslide risk is high', () => {
    expect(recommendationOf(makeSettlement({ risks: risks({ landslide: 'high' }) }))).toBe(
      'relocate',
    );
  });

  it('relocates when residential use is not allowed', () => {
    const zone = { code: 'EE-2', residential_allowed: false };
    expect(recommendationOf(makeSettlement({ prc_zone: zone }))).toBe('relocate');
  });

  it('stays with high wildfire risk and records the warning', () => {
    const evaluation = run([makeSettlement({ risks: risks({ wildfire: 'high' }) })], [])
      .evaluations[0];
    const warning = evaluation?.criteria.find((c) => c.key === 'risk_wildfire');
    expect(evaluation?.recommendation).toBe('stay');
    expect(evaluation?.coverage).toBeNull();
    expect(warning).toMatchObject({ passes: false, source_ids: ['test:wildfire'] });
  });

  it('needs more information when the zone is unknown', () => {
    expect(recommendationOf(makeSettlement({ prc_zone: null }))).toBe('insufficient_information');
    const unknownUse = { code: 'X', residential_allowed: null };
    expect(recommendationOf(makeSettlement({ prc_zone: unknownUse }))).toBe(
      'insufficient_information',
    );
  });

  it('flags services and legal criteria as without data', () => {
    const criteria = run([makeSettlement()], [makeLand()]).evaluations[0]?.criteria ?? [];
    const pending = criteria.filter((c) => c.passes === null).map((c) => c.key);
    expect(pending).toEqual(['services', 'legal_clean']);
  });
});

describe('candidate blocking', () => {
  const settlement = makeSettlement({ prc_zone: null });

  it('blocks high tsunami and landslide risk', () => {
    const tsunami = candidateOf(settlement, makeLand({ risks: risks({ tsunami: 'high' }) }));
    const landslide = candidateOf(settlement, makeLand({ risks: risks({ landslide: 'high' }) }));
    expect(tsunami.blocking_issues).toEqual(['risk_high']);
    expect(landslide.blocking_issues).toEqual(['risk_high']);
  });

  it('does not block high wildfire risk and scores risk at zero', () => {
    const candidate = candidateOf(settlement, makeLand({ risks: risks({ wildfire: 'high' }) }));
    const risk = candidate.breakdown.find((item) => item.key === 'risk');
    expect(candidate.blocking_issues).toEqual([]);
    expect(risk?.normalized).toBe(0);
    expect(candidate.score).toBeGreaterThan(0);
  });

  it('blocks non residential zones and occupied lands', () => {
    const zone = { code: 'RE', residential_allowed: false };
    expect(candidateOf(settlement, makeLand({ prc_zone: zone })).blocking_issues).toEqual([
      'residential_not_allowed',
    ]);
    const occupied = makeLand({ vacant: { value: false, source_id: 'sii_mapas:x' } });
    expect(candidateOf(settlement, occupied).blocking_issues).toEqual(['not_vacant']);
  });

  it('keeps unknown data visible without blocking', () => {
    const land = makeLand({
      prc_zone: null,
      vacant: { value: null, source_id: 'sii_mapas:x' },
      risks: risks({ tsunami: 'unknown' }),
    });
    const candidate = candidateOf(settlement, land);
    expect(candidate.blocking_issues).toEqual([]);
    expect(candidate.breakdown.find((item) => item.key === 'risk')?.normalized).toBe(
      rules.risk_scores.unknown,
    );
  });

  it('puts blocked candidates last with score zero', () => {
    const lands = [
      makeLand({ id: '05109-1-1', vacant: { value: false, source_id: 'x' } }, 100),
      makeLand({ id: '05109-1-2' }, 500),
      makeLand({ id: '05109-1-3' }, 200),
    ];
    const candidates = run([settlement], lands).evaluations[0]?.candidates ?? [];
    expect(candidates.map((c) => c.land_id)).toEqual(['05109-1-3', '05109-1-2', '05109-1-1']);
    expect(candidates[2]?.score).toBe(0);
  });

  it('omits lands beyond the maximum distance and from other communes', () => {
    const far = makeLand({ id: '05109-1-4' }, rules.candidate_filters.max_distance_m + 500);
    const other = makeLand({ id: '05101-1-5', commune: 'Valparaíso' }, 100);
    expect(run([settlement], [far, other]).evaluations[0]?.candidates).toEqual([]);
  });

  it('computes score as the sum of points', () => {
    const candidate = candidateOf(settlement, makeLand());
    const total = candidate.breakdown.reduce((sum, item) => sum + item.points, 0);
    expect(candidate.score).toBeCloseTo(total, 6);
    expect(candidate.breakdown.map((item) => [item.key, item.normalized, item.points])).toEqual([
      ['distance', 0.9996, 29.99],
      ['capacity_fit', 0.5, 12.5],
      ['risk', 0.67, 13.4],
      ['services', 0, 0],
      ['legal_clean', 0, 0],
    ]);
    expect(candidate.score).toBe(55.89);
  });
});

describe('coverage', () => {
  const candidate = (landId: string, blocked = false): Candidate => ({
    land_id: landId,
    score: 10,
    distance_m: 10,
    breakdown: [],
    blocking_issues: blocked ? ['not_vacant'] : [],
  });
  const capacities: Record<string, number | null> = { a: 60, b: 70, c: null, d: 500 };
  const capacityOf = (id: string) => capacities[id] ?? null;

  it('is covered when capacity reaches the households, capped at them', () => {
    expect(computeCoverage([candidate('a'), candidate('b')], 100, capacityOf)).toMatchObject({
      covered_households: 100,
      gap_households: 0,
      status: 'covered',
    });
  });

  it('is partial when there is capacity but a gap remains', () => {
    expect(computeCoverage([candidate('a'), candidate('c')], 100, capacityOf)).toMatchObject({
      covered_households: 60,
      gap_households: 40,
      candidates_without_capacity: 1,
      status: 'partial',
    });
  });

  it('is none without eligible candidates', () => {
    expect(computeCoverage([candidate('d', true)], 100, capacityOf)).toMatchObject({
      covered_households: 0,
      gap_households: 100,
      status: 'none',
    });
  });

  it('is unknown when eligible candidates have no capacity', () => {
    expect(computeCoverage([candidate('c')], 100, capacityOf)).toMatchObject({
      candidates_without_capacity: 1,
      status: 'unknown',
    });
  });
});

describe('commune summary', () => {
  it('counts a land once even when it serves several settlements', () => {
    const settlements = [
      makeSettlement({ id: 'cnc2022-1', households: 100 }, 0),
      makeSettlement({ id: 'cnc2022-2', households: 40 }, 100),
    ];
    const lands = [
      makeLand({ id: '05109-1-1', estimated_capacity_households: 30 }, 50),
      makeLand({ id: '05109-1-2', estimated_capacity_households: null }, 60),
    ];
    const summary = run(settlements, lands).summaries[0];
    expect(summary).toMatchObject({
      settlements: 2,
      households: 140,
      eligible_lands: 2,
      capacity_households: 30,
      lands_without_capacity: 1,
      gap_households: 110,
      commune_code: '05109',
    });
  });
});

const INPUTS = [
  SETTLEMENTS_OUTPUT,
  LANDS_OUTPUT,
  SOURCES_OUTPUT,
  EVALUATIONS_OUTPUT,
  COMMUNE_SUMMARY_OUTPUT,
];

const requireOutputs = (): void => {
  const missing = INPUTS.map((output) => dataPath(...output)).filter((file) => !existsSync(file));
  if (missing.length > 0) {
    throw new Error(
      `Missing data files, run the pipeline and npm run evaluate: ${missing.join(', ')}`,
    );
  }
};

const readJson = <Value>(output: readonly string[]): Value =>
  JSON.parse(readFileSync(dataPath(...output), 'utf-8')) as Value;

const propertiesOf = <Properties>(output: readonly string[]) =>
  readJson<FeatureCollection<Geometry, Properties>>(output).features.map((feature) =>
    placeFeature(feature.geometry, feature.properties as Properties),
  );

describe('engine over data/processed', () => {
  requireOutputs();
  const sources = readJson<SourceRecord[]>(SOURCES_OUTPUT);
  const input: EngineInput = {
    settlements: propertiesOf<Settlement>(SETTLEMENTS_OUTPUT),
    lands: propertiesOf<Land>(LANDS_OUTPUT),
    rules,
    generatedAt: GENERATED_AT,
  };
  const output = runEngine(input);

  it('validates every evaluation and summary against the contracts', () => {
    const evaluationErrors = output.evaluations.flatMap((e) =>
      contractErrors('evaluation.schema.json', e),
    );
    const summaryErrors = output.summaries.flatMap((s) =>
      contractErrors('commune-summary.schema.json', s),
    );
    expect(evaluationErrors).toEqual([]);
    expect(summaryErrors).toEqual([]);
  });

  it('emits only source ids present in sources.json', () => {
    expect(missingSourceIds(output.evaluations, output.summaries, sources)).toEqual([]);
  });

  it('produces one evaluation per settlement', () => {
    expect(output.evaluations).toHaveLength(input.settlements.length);
  });

  it('is deterministic for the same inputs', () => {
    expect(runEngine(input)).toEqual(output);
  });

  it('scores a known candidate with fixed values', () => {
    const evaluation = output.evaluations.find((e) => e.settlement_id === 'cnc2022-510144');
    const candidate = evaluation?.candidates.find((c) => c.land_id === '05101-7100-3');
    expect(candidate?.distance_m).toBe(1367.3);
    expect(candidate?.breakdown.map((item) => [item.key, item.points])).toEqual([
      ['distance', 3.32],
      ['capacity_fit', 0],
      ['risk', 13.4],
      ['services', 0],
      ['legal_clean', 0],
    ]);
    expect(candidate?.score).toBe(16.72);
  });

  it('keeps the written files valid against the contracts', () => {
    const errors = [
      ...readJson<unknown[]>(EVALUATIONS_OUTPUT).flatMap((e) =>
        contractErrors('evaluation.schema.json', e),
      ),
      ...readJson<unknown[]>(COMMUNE_SUMMARY_OUTPUT).flatMap((s) =>
        contractErrors('commune-summary.schema.json', s),
      ),
    ];
    expect(errors).toEqual([]);
  });
});

describe('rules validation', () => {
  const valid = () => JSON.parse(JSON.stringify(rules)) as typeof rules;

  it('accepts the configured rules', () => {
    expect(() => validateRules(valid())).not.toThrow();
  });

  it('names a missing risk score', () => {
    const broken = valid() as unknown as { risk_scores: Record<string, number> };
    delete broken.risk_scores.medium;
    expect(() => validateRules(broken)).toThrow('risk_scores.medium');
  });

  it('names a missing filter key', () => {
    const broken = valid() as unknown as { candidate_filters: Record<string, unknown> };
    delete broken.candidate_filters.max_distance_m;
    expect(() => validateRules(broken)).toThrow('candidate_filters.max_distance_m');
  });

  it('names a profile with a missing weight or a wrong sum', () => {
    const missing = valid();
    delete (missing.profiles.serviu?.weights as Partial<Record<string, number>>).risk;
    expect(() => validateRules(missing)).toThrow('profiles.serviu.weights.risk');
    const wrongSum = valid();
    if (wrongSum.profiles.comite) {
      wrongSum.profiles.comite.weights.distance = 0.9;
    }
    expect(() => validateRules(wrongSum)).toThrow('profiles.comite.weights must sum to 1');
  });
});

describe('additional engine rules', () => {
  const settlement = makeSettlement({ prc_zone: null });

  it('averages the linear scores of the available service distances', () => {
    const land = makeLand({
      services: { school_m: 500, health_center_m: 2000, transport_m: null },
    });
    const services = candidateOf(settlement, land).breakdown.find((i) => i.key === 'services');
    expect(services?.normalized).toBe(0.5);
    expect(services?.raw_value).toEqual({
      school_m: 500,
      health_center_m: 2000,
      transport_m: null,
    });
  });

  it('gives full capacity fit to a settlement without households', () => {
    const empty = makeSettlement({ households: 0, prc_zone: null });
    const fit = candidateOf(empty, makeLand()).breakdown.find((i) => i.key === 'capacity_fit');
    expect(fit?.normalized).toBe(1);
  });

  it('leaves stay settlements without candidates and coverage', () => {
    const evaluation = run([makeSettlement()], [makeLand()]).evaluations[0];
    expect(evaluation).toMatchObject({ recommendation: 'stay', candidates: [], coverage: null });
  });

  it('excludes blocked lands from coverage', () => {
    const blocked = makeLand({
      id: '05109-1-2',
      vacant: { value: false, source_id: 'x' },
      estimated_capacity_households: 500,
    });
    const coverage = run([settlement], [makeLand(), blocked]).evaluations[0]?.coverage;
    expect(coverage).toMatchObject({
      covered_households: 50,
      gap_households: 50,
      status: 'partial',
    });
  });
});
