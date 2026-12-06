import type { Land } from '@hif/contracts';
import rules from '../../../../config/rules.json';
import type { LandCollection } from '../../services/api/staticData';

const filters = rules.candidate_filters;

export const isLandEligible = (land: Land) => {
  const vacantOk = !filters.require_vacant || land.vacant.value === true;
  const residentialOk =
    !filters.require_residential_allowed || land.prc_zone?.residential_allowed === true;
  const riskOk = !land.risks.some((risk) => filters.exclude_risk_levels.includes(risk.level));
  return vacantOk && residentialOk && riskOk;
};

export const buildLandLayer = (collection: LandCollection, commune: string): LandCollection => ({
  type: 'FeatureCollection',
  features: collection.features
    .filter((feature) => feature.properties.commune === commune)
    .map((feature) => ({
      ...feature,
      properties: { ...feature.properties, eligible: isLandEligible(feature.properties) },
    })),
});
