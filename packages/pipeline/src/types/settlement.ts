export type RiskType = 'tsunami' | 'flood' | 'landslide' | 'wildfire';
export type RiskLevel = 'none' | 'low' | 'medium' | 'high' | 'unknown';

export interface Risk {
  type: RiskType;
  level: RiskLevel;
  source_id: string;
}

export interface PrcZoneRef {
  code: string;
  residential_allowed: boolean | null;
  source_id: string;
}

export interface SettlementProperties {
  id: string;
  name: string;
  commune: string;
  households: number;
  area_m2: number | null;
  land_ownership: 'fiscal' | 'unknown';
  fiscal_land_ids: string[];
  prc_zone: PrcZoneRef | null;
  risks: Risk[];
  eviction_rulings: {
    source_id: string;
    confirmed_by_human: boolean;
    confirmed_by?: string | null;
  }[];
  policy_status: 'radicacion_in_progress' | 'titles_delivered' | 'no_intervention' | 'unknown';
  source_ids: string[];
}

export interface SourceRecord {
  id: string;
  type: string;
  title: string;
  url: string | null;
  reference: string | null;
  excerpt: string | null;
  data_date: string | null;
  retrieved_at: string;
}
