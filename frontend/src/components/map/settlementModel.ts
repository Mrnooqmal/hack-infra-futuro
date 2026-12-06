import type { Evaluation, Settlement } from '@hif/contracts';
import type { Position } from 'geojson';
import type { StatusTone } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { SettlementCollection } from '../../services/api/staticData';
import { fillTemplate, formatNumber } from './format';

export type Recommendation = Evaluation['recommendation'] | 'pending';

export type CheckKind = 'ok' | 'bad' | 'unknown';

export type SettlementCheck = {
  label: string;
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
  coveredRatio: number | null;
};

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
  return { label: TEXTS.map.checks.zone, value, kind };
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
    return { label: TEXTS.map.riskLabels[type], value, kind };
  });

const ownershipCheck = (settlement: Settlement): SettlementCheck =>
  settlement.land_ownership === 'fiscal'
    ? { label: TEXTS.map.checks.ownership, value: CHECK_TEXT.ownershipFiscal, kind: 'ok' }
    : { label: TEXTS.map.checks.ownership, value: CHECK_TEXT.ownershipUnknown, kind: 'unknown' };

const evictionsCheck = (settlement: Settlement): SettlementCheck => {
  const confirmed = settlement.eviction_rulings.filter(
    (ruling) => ruling.confirmed_by_human,
  ).length;
  const pending = settlement.eviction_rulings.length - confirmed;
  const label = TEXTS.map.checks.evictions;
  if (confirmed > 0) {
    return {
      label,
      value: fillTemplate(CHECK_TEXT.evictionsConfirmed, { n: confirmed }),
      kind: 'bad',
    };
  }
  if (pending > 0) {
    return {
      label,
      value: fillTemplate(CHECK_TEXT.evictionsPending, { n: pending }),
      kind: 'unknown',
    };
  }
  return { label, value: CHECK_TEXT.evictionsNone, kind: 'ok' };
};

const nearbyText = (evaluation: Evaluation | undefined, households: number) => {
  if (!evaluation) return TEXTS.map.nearbyPending;
  if (evaluation.recommendation === 'stay') return TEXTS.map.nearbyStay;
  if (evaluation.recommendation === 'insufficient_information') return TEXTS.map.nearbyMissing;
  const eligible = evaluation.candidates.filter((c) => !c.blocking_issues?.length).length;
  return fillTemplate(TEXTS.map.nearbyCoverage, {
    lands: eligible,
    covered: formatNumber(evaluation.coverage?.covered_households ?? 0),
    total: formatNumber(households),
  });
};

const coveredRatio = (evaluation: Evaluation | undefined) => {
  const coverage = evaluation?.recommendation === 'relocate' ? evaluation.coverage : null;
  if (!coverage || coverage.households === 0) return null;
  return coverage.covered_households / coverage.households;
};

export const buildSettlementViews = (
  collection: SettlementCollection,
  evaluations: Evaluation[] | null,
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
        nearbyText: nearbyText(evaluation, settlement.households),
        coveredRatio: coveredRatio(evaluation),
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
