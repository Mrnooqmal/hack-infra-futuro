import type { AgentRun, ReportJob } from '@hif/contracts';
import { useCallback, useEffect, useState } from 'react';
import { REPORT_POLL_INTERVAL_MS } from '../constants/caseFile';
import { ApiRequestError, caseFileApi } from '../services/api/caseFile';

const HTTP_SERVICE_UNAVAILABLE = 503;

export type CaseFileState =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error'; unavailable: boolean }
  | { status: 'job'; job: ReportJob; run: AgentRun | null };

const isActive = (job: ReportJob) => job.status === 'pending' || job.status === 'running';

const loadSnapshot = async (settlementId: string): Promise<CaseFileState> => {
  const job = await caseFileApi.getReportJob(settlementId);
  if (!job) return { status: 'empty' };
  const run = job.agent_run_id ? await caseFileApi.getAgentRun(job.agent_run_id) : null;
  return { status: 'job', job, run };
};

export const useCaseFile = (settlementId: string) => {
  const [state, setState] = useState<CaseFileState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const next = await loadSnapshot(settlementId);
        if (!active) return;
        setState(next);
        if (next.status === 'job' && isActive(next.job)) {
          timer = setTimeout(poll, REPORT_POLL_INTERVAL_MS);
        }
      } catch (error) {
        const unavailable =
          error instanceof ApiRequestError && error.status === HTTP_SERVICE_UNAVAILABLE;
        if (active) setState({ status: 'error', unavailable });
      }
    };
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [settlementId, attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  const generate = useCallback(
    async (landId: string | null) => {
      setStarting(true);
      setStartFailed(false);
      try {
        await caseFileApi.createReport({ settlement_id: settlementId, land_id: landId });
        setAttempt((value) => value + 1);
      } catch {
        setStartFailed(true);
      } finally {
        setStarting(false);
      }
    },
    [settlementId],
  );

  return { state, reload, generate, starting, startFailed };
};
