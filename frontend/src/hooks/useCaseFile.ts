import type { AgentRun, ReportJob } from '@hif/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { REPORT_POLL_INTERVAL_MS, REPORT_UPDATE_ATTEMPTS } from '../constants/caseFile';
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

const reportVersion = (state: CaseFileState): string | null => {
  if (state.status !== 'job' || !state.job.report) return null;
  const { revision, updated_at, generated_at } = state.job.report;
  return `${revision ?? 0}:${updated_at ?? generated_at}`;
};

export const useCaseFile = (settlementId: string) => {
  const [state, setState] = useState<CaseFileState>({ status: 'loading' });
  const stateRef = useRef(state);
  const followTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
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

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => () => clearTimeout(followTimer.current), [settlementId]);

  const followUpdates = useCallback(() => {
    clearTimeout(followTimer.current);
    const since = reportVersion(stateRef.current);
    if (since === null) return;
    let attempts = 0;
    const check = async () => {
      attempts += 1;
      try {
        const next = await loadSnapshot(settlementId);
        if (reportVersion(next) !== since && next.status === 'job') {
          setState(next);
          return;
        }
      } catch {
        return;
      }
      if (attempts < REPORT_UPDATE_ATTEMPTS) {
        followTimer.current = setTimeout(check, REPORT_POLL_INTERVAL_MS);
      }
    };
    void check();
  }, [settlementId]);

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

  return { state, reload, generate, followUpdates, starting, startFailed };
};
