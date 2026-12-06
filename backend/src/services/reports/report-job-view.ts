import type { Report, ReportJob } from '@hif/contracts';
import type { StoredJob } from '../../repositories/report-jobs-repository';

export const toReportJob = (stored: StoredJob, report?: Report): ReportJob => ({
  report_id: stored.report_id,
  settlement_id: stored.settlement_id,
  land_id: stored.land_id ?? null,
  status: stored.status,
  created_at: stored.created_at,
  updated_at: stored.updated_at,
  agent_run_id: stored.agent_run_id ?? null,
  ...(stored.error ? { error: stored.error } : {}),
  ...(report ? { report } : {}),
});
