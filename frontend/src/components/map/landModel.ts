import type { Land } from '@hif/contracts';
import rules from '../../../../config/rules.json';
import type { LandCollection } from '../../services/api/staticData';

const filters = rules.candidate_filters;
const blockingRiskTypes: string[] = rules.risk_rules.blocking_types;

const hasBlockingRisk = (land: Land) =>
  land.risks.some(
    (risk) =>
      blockingRiskTypes.includes(risk.type) && filters.exclude_risk_levels.includes(risk.level),
  );

export const isLandEligible = (land: Land) => {
  const vacantOk = !filters.require_vacant || land.vacant.value !== false;
  const residentialOk =
    !filters.require_residential_allowed || land.prc_zone?.residential_allowed !== false;
  const riskOk = filters.exclude_risk_levels.length === 0 || !hasBlockingRisk(land);
  return vacantOk && residentialOk && riskOk;
};

export const indexLands = (collection: LandCollection) =>
  new Map(collection.features.map((feature) => [feature.properties.id, feature.properties]));

export const buildLandLayer = (collection: LandCollection, commune: string): LandCollection => ({
  type: 'FeatureCollection',
  features: collection.features
    .filter((feature) => feature.properties.commune === commune)
    .map((feature) => ({
      ...feature,
      properties: { ...feature.properties, eligible: isLandEligible(feature.properties) },
    })),
});
