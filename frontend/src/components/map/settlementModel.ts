import type { Evaluation, Land, Settlement } from '@hif/contracts';
import type { Position } from 'geojson';
import rules from '../../../../config/rules.json';
import type { StatusTone } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { SettlementCollection } from '../../services/api/staticData';
import { fillTemplate, formatNumber } from './format';
import type { Weights } from './ranking';

export type Recommendation = Evaluation['recommendation'] | 'pending';

export type CheckKind = 'ok' | 'bad' | 'unknown';

export type SettlementCheck = {
  label: string;
  short: string;
  value: string;
  kind: CheckKind;
};

export type SettlementView = {
  id: string;
  name: string;
  households: number;
  householdsText: string;
  recommendation: Recommendation;
  recLabel: string;
  tone: StatusTone;
  center: [number, number];
  landChecks: SettlementCheck[];
  riskChecks: SettlementCheck[];
  nearbyText: string;
  coverage: CoverageView | null;
  rulesVersion: string | null;
  sourceIds: string[];
  candidates: CandidateView[];
};

export type CoverageView = {
  text: string;
  ariaLabel: string;
  ratio: number;
  note: string | null;
};

export type CandidateView = {
  landId: string;
  rol: string;
  title: string;
  address: string | null;
  distanceText: string;
  capacityText: string;
  eligible: boolean;
  distanceM: number;
  normalized: Partial<Weights>;
  reasonText: string | null;
  sourceIds: string[];
};

type Candidate = Evaluation['candidates'][number];

export const RECOMMENDATIONS: Recommendation[] = [
  'stay',
  'relocate',
  'insufficient_information',
  'pending',
];

export const REC_TONE: Record<Recommendation, StatusTone> = {
  stay: 'info',
  relocate: 'warning',
  insufficient_information: 'neutral',
  pending: 'neutral',
};

const CHECK_TEXT = TEXTS.map.checkValues;

const RISK_TEXT: Record<Settlement['risks'][number]['level'], [string, CheckKind]> = {
  none: [CHECK_TEXT.riskNone, 'ok'],
  low: [CHECK_TEXT.riskLow, 'ok'],
  medium: [CHECK_TEXT.riskMedium, 'bad'],
  high: [CHECK_TEXT.riskHigh, 'bad'],
  unknown: [CHECK_TEXT.riskUnknown, 'unknown'],
};

const collectPositions = (geometry: SettlementCollection['features'][number]['geometry']) =>
  geometry.type === 'Polygon' ? geometry.coordinates.flat() : geometry.coordinates.flat(2);

const boundsCenter = (positions: Position[]): [number, number] => {
  const lngs = positions.map((position) => position[0] ?? 0);
  const lats = positions.map((position) => position[1] ?? 0);
  return [(Math.min(...lngs) + Math.max(...lngs)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2];
};

const zoneCheck = (settlement: Settlement): SettlementCheck => {
  const allowed = settlement.prc_zone?.residential_allowed ?? null;
  const [value, kind]: [string, CheckKind] =
    allowed === null
      ? [CHECK_TEXT.zoneUnknown, 'unknown']
      : allowed
        ? [CHECK_TEXT.zoneAllows, 'ok']
        : [CHECK_TEXT.zoneForbids, 'bad'];
  return { label: TEXTS.map.checks.zone, short: TEXTS.map.checksShort.zone, value, kind };
};

const RISK_TYPES: Settlement['risks'][number]['type'][] = [
  'tsunami',
  'flood',
  'landslide',
  'wildfire',
];

const riskChecks = (settlement: Settlement): SettlementCheck[] =>
  RISK_TYPES.map((type) => {
    const level = settlement.risks.find((risk) => risk.type === type)?.level ?? 'unknown';
    const [value, kind] = RISK_TEXT[level];
    return { label: TEXTS.map.riskLabels[type], short: TEXTS.map.riskShort[type], value, kind };
  });

const ownershipCheck = (settlement: Settlement): SettlementCheck =>
  settlement.land_ownership === 'fiscal'
    ? {
        label: TEXTS.map.checks.ownership,
        short: TEXTS.map.checksShort.ownership,
        value: CHECK_TEXT.ownershipFiscal,
        kind: 'ok',
      }
    : {
        label: TEXTS.map.checks.ownership,
        short: TEXTS.map.checksShort.ownership,
        value: CHECK_TEXT.ownershipUnknown,
        kind: 'unknown',
      };

const evictionsCheck = (settlement: Settlement): SettlementCheck => {
  const confirmed = settlement.eviction_rulings.filter(
    (ruling) => ruling.confirmed_by_human,
  ).length;
  const pending = settlement.eviction_rulings.length - confirmed;
  const label = TEXTS.map.checks.evictions;
  const short = TEXTS.map.checksShort.evictions;
  if (confirmed > 0) {
    return {
      label,
      short,
      value: fillTemplate(CHECK_TEXT.evictionsConfirmed, { n: confirmed }),
      kind: 'bad',
    };
  }
  if (pending > 0) {
    return {
      label,
      short,
      value: fillTemplate(CHECK_TEXT.evictionsPending, { n: pending }),
      kind: 'unknown',
    };
  }
  return { label, short, value: CHECK_TEXT.evictionsNone, kind: 'ok' };
};

const MAX_DISTANCE_TEXT = formatNumber(rules.candidate_filters.max_distance_m);

const isEligible = (candidate: Candidate) => (candidate.blocking_issues ?? []).length === 0;

const discardReason = (candidate: Candidate) => {
  const issues = candidate.blocking_issues ?? [];
  return issues.length === 0
    ? null
    : issues.map((issue) => TEXTS.map.blockingIssues[issue]).join(' · ');
};

const toCandidateView = (candidate: Candidate, land: Land | undefined): CandidateView => {
  const capacity = land?.estimated_capacity_households ?? null;
  return {
    landId: candidate.land_id,
    rol: land?.rol ?? candidate.land_id,
    title: fillTemplate(TEXTS.map.candidateRol, { rol: land?.rol ?? candidate.land_id }),
    address: land?.address ?? null,
    distanceText: fillTemplate(TEXTS.map.candidateDistance, {
      distance: formatNumber(Math.round(candidate.distance_m)),
    }),
    capacityText:
      capacity === null
        ? TEXTS.map.candidateNoCapacity
        : fillTemplate(TEXTS.map.candidateCapacity, { n: formatNumber(capacity) }),
    eligible: isEligible(candidate),
    distanceM: candidate.distance_m,
    normalized: Object.fromEntries(
      candidate.breakdown.map((item) => [item.key, item.normalized]),
    ) as Partial<Weights>,
    reasonText: discardReason(candidate),
    sourceIds: [...new Set(candidate.breakdown.flatMap((item) => item.source_ids))],
  };
};

const nearbyText = (evaluation: Evaluation | undefined) => {
  if (!evaluation) return TEXTS.map.nearbyPending;
  if (evaluation.recommendation === 'stay') return TEXTS.map.nearbyStay;
  const total = evaluation.candidates.length;
  const lead =
    evaluation.recommendation === 'insufficient_information' ? `${TEXTS.map.nearbyMissing} ` : '';
  if (total === 0)
    return lead + fillTemplate(TEXTS.map.nearbyNone, { distance: MAX_DISTANCE_TEXT });
  return (
    lead +
    fillTemplate(TEXTS.map.nearbyEligible, {
      eligible: evaluation.candidates.filter(isEligible).length,
      candidates: total,
      distance: MAX_DISTANCE_TEXT,
    })
  );
};

const coverageView = (evaluation: Evaluation | undefined): CoverageView | null => {
  const coverage = evaluation?.recommendation === 'stay' ? null : evaluation?.coverage;
  if (!coverage || coverage.households === 0 || evaluation?.candidates.length === 0) {
    return null;
  }
  const values = {
    covered: formatNumber(coverage.covered_households),
    total: formatNumber(coverage.households),
    gap: formatNumber(coverage.gap_households),
  };
  return {
    text: fillTemplate(
      coverage.gap_households === 0 ? TEXTS.map.coverageFull : TEXTS.map.coverageCovers,
      values,
    ),
    ariaLabel: fillTemplate(TEXTS.map.coverageAria, values),
    ratio: coverage.covered_households / coverage.households,
    note: coverage.candidates_without_capacity > 0 ? TEXTS.map.coverageNoCapacity : null,
  };
};

export const buildSettlementViews = (
  collection: SettlementCollection,
  evaluations: Evaluation[] | null,
  lands: Map<string, Land>,
  commune: string,
): SettlementView[] => {
  const byId = new Map(
    (evaluations ?? []).map((evaluation) => [evaluation.settlement_id, evaluation]),
  );
  return collection.features
    .filter((feature) => feature.properties.commune === commune)
    .map((feature) => {
      const settlement = feature.properties;
      const evaluation = byId.get(settlement.id);
      const recommendation: Recommendation = evaluation?.recommendation ?? 'pending';
      return {
        id: settlement.id,
        name: settlement.name,
        households: settlement.households,
        householdsText: `${formatNumber(settlement.households)} ${TEXTS.map.households}`,
        recommendation,
        recLabel: TEXTS.map.recs[recommendation],
        tone: REC_TONE[recommendation],
        center: boundsCenter(collectPositions(feature.geometry)),
        landChecks: [zoneCheck(settlement), ownershipCheck(settlement), evictionsCheck(settlement)],
        riskChecks: riskChecks(settlement),
        nearbyText: nearbyText(evaluation),
        coverage: coverageView(evaluation),
        rulesVersion: evaluation?.rules_version ?? null,
        sourceIds: [
          ...new Set([
            ...settlement.source_ids,
            ...(evaluation?.criteria ?? []).flatMap((criterion) => criterion.source_ids),
          ]),
        ],
        candidates: (evaluation?.candidates ?? []).map((candidate) =>
          toCandidateView(candidate, lands.get(candidate.land_id)),
        ),
      };
    })
    .sort((a, b) => b.households - a.households);
};

export const matchesFilter = (view: SettlementView, filter: string, query: string) => {
  const normalized = query.trim().toLocaleLowerCase('es-CL');
  const byFilter = filter === 'all' || filter === view.recommendation;
  return byFilter && (!normalized || view.name.toLocaleLowerCase('es-CL').includes(normalized));
};

export const listCommunes = (collection: SettlementCollection) =>
  [...new Set(collection.features.map((feature) => feature.properties.commune))].sort((a, b) =>
    a.localeCompare(b, 'es-CL'),
  );
