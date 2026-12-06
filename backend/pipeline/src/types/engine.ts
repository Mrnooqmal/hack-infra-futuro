import type { Evaluation } from '@hif/contracts';

export type Recommendation = Evaluation['recommendation'];
export type Candidate = Evaluation['candidates'][number];
export type BreakdownItem = Candidate['breakdown'][number];
export type CriterionKey = BreakdownItem['key'];
export type BlockingIssue = NonNullable<Candidate['blocking_issues']>[number];
export type Criterion = Evaluation['criteria'][number];
export type Coverage = NonNullable<Evaluation['coverage']>;
export type CoverageStatus = Coverage['status'];

export type RiskLevel = 'none' | 'low' | 'medium' | 'high' | 'unknown';

export interface DistanceScoring {
  full_points_until: number;
  zero_points_at: number;
}

export interface Profile {
  label: string;
  weights: Record<CriterionKey, number>;
}

export interface Rules {
  version: string;
  stay: { blocking: BlockingIssue[]; requires_known: string[] };
  risk_rules: { blocking_types: string[]; warning_types: string[] };
  candidate_filters: {
    max_distance_m: number;
    require_vacant: boolean;
    require_residential_allowed: boolean;
    exclude_risk_levels: RiskLevel[];
  };
  risk_scores: Record<RiskLevel, number>;
  distance_scoring_m: DistanceScoring;
  services_scoring_m: DistanceScoring;
  weights_editable: CriterionKey[];
  profiles: Record<string, Profile>;
  criteria_labels: Record<string, string>;
}
