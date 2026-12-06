export type Source = {
  id: string;
  type:
    | 'minvu_catastro'
    | 'bienes_nacionales'
    | 'sii_mapas'
    | 'prc'
    | 'senapred'
    | 'contraloria_dictamen'
    | 'court_ruling'
    | 'ley_chile'
    | 'mineduc'
    | 'minsal'
    | 'web'
    | 'manual'
    | 'uploaded_document'
    | 'rules_engine';
  title: string;
  url?: string | null;
  reference?: string | null;
  excerpt?: string | null;
  data_date?: string | null;
  retrieved_at: string;
};

export interface AgentRun {
  id: string;
  report_id: string;
  settlement_id: string;
  land_id: string | null;
  model: string;
  status: 'running' | 'completed' | 'stopped_by_limit' | 'failed';
  limits: {
    max_tool_calls: number;
    max_cost_usd: number;
  };
  usage: {
    tool_calls: number;
    input_tokens: number;
    output_tokens: number;
    cost_usd: number;
  };
  steps: {
    order: number;
    at: string;
    kind: 'plan' | 'tool_call' | 'read_document' | 'check_requirement' | 'draft' | 'validation';
    summary: string;
    tool: string | null;
    input?: {} | null;
    source_ids: string[];
    result: 'ok' | 'rejected' | 'error';
  }[];
  started_at: string;
  finished_at: string | null;
}
export interface ApiError {
  code: string;
  message: string;
  trace_id: string;
}
export interface ReportRequest {
  settlement_id: string;
  land_id?: string | null;
}
export interface ReportJob {
  report_id: string;
  settlement_id: string;
  land_id?: string | null;
  status: 'pending' | 'running' | 'done' | 'failed';
  report?: Report;
  error?: ApiError;
  created_at: string;
  updated_at: string;
  agent_run_id?: string | null;
}
export interface Report {
  id: string;
  settlement_id: string;
  land_id?: string | null;
  recommendation: 'stay' | 'relocate' | 'insufficient_information';
  summary: {
    text: string;
    source_ids: string[];
  };
  briefing?: {
    progress: {
      met: number;
      at_risk: number;
      missing: number;
      unknown: number;
      total: number;
    };
    lines: {
      kind: 'coverage' | 'ready' | 'observation' | 'pending' | 'next_action';
      text: string;
      source_ids: string[];
      step_orders: number[];
    }[];
  } | null;
  criteria: {
    key: string;
    label: string;
    value: unknown;
    passes: boolean | null;
    source_ids: string[];
  }[];
  legal_layer: {
    kind: 'dictamen' | 'ruling' | 'norm';
    statement: string;
    source_ids: string[];
  }[];
  procedure_route: {
    template_id:
      'fiscal_residential' | 'fiscal_non_residential' | 'stay_fiscal' | 'stay_unknown_ownership';
    steps: {
      order: number;
      step_id?: string;
      title: string;
      requirement: string;
      responsible: string;
      legal_term_days?: number | null;
      legal_basis_source_ids: string[];
      status: 'met' | 'missing' | 'at_risk' | 'unknown';
      evidence_source_ids: string[];
      status_note?: {
        text: string;
        source_ids: string[];
        origin: 'agent' | 'risk_rule' | 'document_review' | 'person';
        document_id: string | null;
        updated_at: string;
        previous_status?: 'met' | 'missing' | 'at_risk' | 'unknown' | null;
      } | null;
      expected_documents?: {
        checklist_id: string;
        title: string;
      }[];
    }[];
  } | null;
  missing_data: string[];
  sources: Source[];
  rules_version: string;
  generated_at: string;
  generated_by: 'pregenerated' | 'live';
  coverage: {
    households: number;
    covered_households: number;
    gap_households: number;
    candidates_without_capacity: number;
    status: 'covered' | 'partial' | 'none' | 'unknown';
  } | null;
  drafts: {
    id: string;
    kind: 'bbnn_destination_request' | 'dom_inquiry';
    title: string;
    body: string;
    source_ids: string[];
    status: 'draft';
  }[];
  agent_run_id: string | null;
  revision?: number;
  updated_at?: string;
}
export interface DecisionCreated {
  id: string;
  content_hash: string;
}
export interface VoiceQueryRequest {
  settlement_id: string;
  question: string;
}
export interface VoiceQueryResponse {
  answer: string;
  source_ids: string[];
}
export interface DocumentUploadRequest {
  file_name: string;
  content_type:
    | 'application/pdf'
    | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    | 'text/plain'
    | 'text/markdown';
  size_bytes: number;
  replaces_document_id?: string;
}
export interface DocumentUploadTicket {
  document_id: string;
  upload_url: string;
  upload_headers: {
    [k: string]: string;
  };
  expires_at: string;
}
export interface CaseDocument {
  document_id: string;
  settlement_id: string;
  file_name?: string;
  content_type:
    | 'application/pdf'
    | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    | 'text/plain'
    | 'text/markdown';
  size_bytes: number;
  status: 'pending_upload' | 'processing' | 'ready' | 'failed';
  extraction?: 'text' | 'ocr' | null;
  pages?: number | null;
  source_id: string;
  error?: ApiError;
  created_at: string;
  updated_at: string;
  review?: DocumentReview | null;
  series_id: string;
  version: number;
  replaces_document_id?: string | null;
  retired_at?: string | null;
  retired_reason?: 'removed' | 'replaced' | null;
  replaced_by?: string | null;
}
export interface DocumentReview {
  checklist_id: string | null;
  title?: string | null;
  step_ids: string[];
  verdict: 'meets' | 'meets_with_observations' | 'does_not_meet' | 'unidentified';
  items: DocumentReviewItem[];
  reviewed_at: string;
  identified_by?: 'text' | 'agent';
  identification_note?: string | null;
}
export interface DocumentReviewItem {
  id: string;
  requirement: string;
  expected?: string | number | boolean | null;
  found?: string | number | boolean | null;
  result: 'ok' | 'mismatch' | 'missing' | 'not_checked';
  source_id?: string | null;
  check?: 'code' | 'person';
}
export interface CaseDocumentList {
  settlement_id: string;
  documents: CaseDocument[];
}
export interface StepConfirmationRequest {
  decision: 'confirm' | 'reject';
  confirmed_by_role: string;
  note?: string | null;
  report_revision?: number | null;
}
export interface StepConfirmation {
  id: string;
  settlement_id: string;
  report_id: string;
  step_id: string;
  step_order: number;
  decision: 'confirm' | 'reject';
  confirmed_by_role: string;
  note: string | null;
  status_before: 'met' | 'missing' | 'at_risk' | 'unknown';
  status_after: 'met' | 'missing' | 'at_risk' | 'unknown';
  report_revision: number;
  confirmed_at: string;
  content_hash: string;
}
export interface CommuneSummary {
  commune: string;
  commune_code: string;
  settlements: number;
  households: number;
  eligible_lands: number;
  capacity_households: number;
  lands_without_capacity: number;
  gap_households: number;
  source_ids: string[];
  rules_version: string;
  generated_at: string;
}
export interface DecisionRequest {
  settlement_id: string;
  decision: {
    type: 'stay' | 'relocate' | 'defer';
    land_id?: string | null;
    justification?: string | null;
  };
  profile: 'default' | 'serviu' | 'municipio' | 'comite' | 'custom';
  weights: {
    [k: string]: number;
  };
  weights_deviate_from_default?: boolean;
  ranking_snapshot: {
    land_id: string;
    score: number;
    rank: number;
  }[];
  robustness: {
    top_candidate_share: number;
    simulations: number;
  };
  source_ids?: string[];
  rules_version: string;
  decided_by_role: string;
  decided_at: string;
}
export interface DecisionRecord {
  settlement_id: string;
  decision: {
    type: 'stay' | 'relocate' | 'defer';
    land_id?: string | null;
    justification?: string | null;
  };
  profile: 'default' | 'serviu' | 'municipio' | 'comite' | 'custom';
  weights: {
    [k: string]: number;
  };
  weights_deviate_from_default?: boolean;
  ranking_snapshot: {
    land_id: string;
    score: number;
    rank: number;
  }[];
  robustness: {
    top_candidate_share: number;
    simulations: number;
  };
  source_ids?: string[];
  rules_version: string;
  decided_by_role: string;
  decided_at: string;
  id: string;
  content_hash: string;
}
export interface Evaluation {
  settlement_id: string;
  recommendation: 'stay' | 'relocate' | 'insufficient_information';
  criteria: {
    key: string;
    label: string;
    value: unknown;
    passes: boolean | null;
    source_ids: string[];
  }[];
  candidates: {
    land_id: string;
    score: number;
    distance_m: number;
    breakdown: {
      key: 'distance' | 'capacity_fit' | 'risk' | 'services' | 'legal_clean';
      raw_value: unknown;
      normalized: number;
      weight: number;
      points: number;
      source_ids: string[];
    }[];
    blocking_issues?: ('risk_high' | 'residential_not_allowed' | 'not_vacant')[];
  }[];
  rules_version: string;
  generated_at: string;
  coverage: {
    households: number;
    covered_households: number;
    gap_households: number;
    candidates_without_capacity: number;
    status: 'covered' | 'partial' | 'none' | 'unknown';
  } | null;
}
export interface Land {
  id: string;
  rol: string;
  commune: string;
  address?: string | null;
  area_m2: number;
  vacant: {
    value: boolean | null;
    sii_destination?: string | null;
    notes?: string | null;
    source_id: string;
  };
  prc_zone?: {
    code: string;
    residential_allowed: boolean | null;
    max_density_hab_ha?: number | null;
    source_id?: string;
  } | null;
  estimated_capacity_households?: number | null;
  risks: {
    type: 'tsunami' | 'flood' | 'landslide' | 'wildfire';
    level: 'none' | 'low' | 'medium' | 'high' | 'unknown';
    source_id: string;
  }[];
  services: {
    school_m?: number | null;
    health_center_m?: number | null;
    transport_m?: number | null;
    source_ids?: string[];
  };
  legal_evidence: {
    source_id: string;
    summary: string;
  }[];
  source_ids: string[];
}
export interface Settlement {
  id: string;
  name: string;
  commune: string;
  households: number;
  area_m2?: number | null;
  land_ownership: 'fiscal' | 'unknown';
  fiscal_land_ids?: string[];
  prc_zone?: {
    code: string;
    residential_allowed: boolean | null;
    source_id?: string;
  } | null;
  risks: {
    type: 'tsunami' | 'flood' | 'landslide' | 'wildfire';
    level: 'none' | 'low' | 'medium' | 'high' | 'unknown';
    source_id: string;
  }[];
  eviction_rulings: {
    source_id: string;
    confirmed_by_human: boolean;
    confirmed_by?: string | null;
  }[];
  policy_status: 'radicacion_in_progress' | 'titles_delivered' | 'no_intervention' | 'unknown';
  source_ids: string[];
}
