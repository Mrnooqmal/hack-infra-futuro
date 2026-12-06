import { RotateCw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CASE_FILE_FEATURES } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import { useAgentChat } from '../../hooks/useAgentChat';
import { useCaseDocuments } from '../../hooks/useCaseDocuments';
import { useCaseFile, type CaseFileState } from '../../hooks/useCaseFile';
import { caseFileApi, isMockApi } from '../../services/api/caseFile';
import type { SettlementView } from '../map/settlementModel';
import { Button, Card, IconButton, StatusPill, Tabs, type StatusTone } from '../ui';
import { AssistantTab } from './AssistantTab';
import { Composer } from './Composer';
import { countUnread } from './documentModel';
import type { StepLabel } from './DocumentVerdict';
import { DocumentsPane } from './DocumentsPane';
import { ProcedureRoute } from './ProcedureRoute';
import { ReportSummary } from './ReportSummary';
import type { ConfirmStep } from './StepConfirm';
import { reviewedDocuments, withDocumentEvidence } from './stepEvidence';
import { SourceContext, buildSourceIndex, sourceAnchorId, type SourceLookup } from './sources';
import section from './section.module.css';
import styles from './CaseFilePanel.module.css';

type CaseTab = 'agent' | 'report' | 'route' | 'documents';

type JobStatus = 'pending' | 'running' | 'done' | 'failed';

const JOB_TONES: Record<JobStatus, StatusTone> = {
  pending: 'neutral',
  running: 'info',
  done: 'success',
  failed: 'danger',
};

type CaseFilePanelProps = {
  view: SettlementView;
  onClose: () => void;
};

const reportOf = (state: CaseFileState) =>
  state.status === 'job' ? (state.job.report ?? null) : null;

const jobStatusOf = (state: CaseFileState): JobStatus | null =>
  state.status === 'job' ? state.job.status : null;

export const CaseFilePanel = ({ view, onClose }: CaseFilePanelProps) => {
  const [chosenTab, setTab] = useState<CaseTab | null>(null);
  const focusSourceRef = useRef<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const caseFile = useCaseFile(view.id);
  const chat = useAgentChat(view.id);
  const docs = useCaseDocuments(view.id);
  const report = reportOf(caseFile.state);
  const jobStatus = jobStatusOf(caseFile.state);
  const busy = jobStatus === 'pending' || jobStatus === 'running';
  const tab: CaseTab = chosenTab ?? 'agent';

  const sources = useMemo<SourceLookup>(() => {
    const index = buildSourceIndex(report?.sources ?? []);
    return {
      get: (id) => index.get(id),
      show: (id) => {
        focusSourceRef.current = id;
        setTab('report');
      },
    };
  }, [report]);

  useEffect(() => {
    const id = focusSourceRef.current;
    if (!id || tab !== 'report') return;
    const target = document.getElementById(sourceAnchorId(id));
    target?.scrollIntoView({ block: 'center' });
    target?.focus({ preventScroll: true });
    focusSourceRef.current = null;
  });

  const routeView = useMemo(
    () => (report ? withDocumentEvidence(report, docs.documents) : null),
    [report, docs.documents],
  );
  const reviewedKey = reviewedDocuments(docs.documents.filter((doc) => doc.key !== doc.documentId))
    .map((doc) => `${doc.documentId}:${doc.review.reviewed_at}`)
    .sort()
    .join('|');
  const seenReviews = useRef<string | null>(null);
  const { followUpdates } = caseFile;

  useEffect(() => {
    if (seenReviews.current !== null && seenReviews.current !== reviewedKey) followUpdates();
    seenReviews.current = reviewedKey;
  }, [reviewedKey, followUpdates]);
  const stepLabel = useMemo<StepLabel>(() => {
    const steps = new Map(
      (report?.procedure_route?.steps ?? []).flatMap((step) =>
        step.step_id ? [[step.step_id, `${step.order}. ${step.title}`] as const] : [],
      ),
    );
    return (id) => steps.get(id) ?? null;
  }, [report]);

  const revision = report?.revision ?? null;
  const confirmStep = useCallback<ConfirmStep>(
    async (stepId, body, idempotencyKey) => {
      const confirmation = await caseFileApi.confirmStep(
        view.id,
        stepId,
        { ...body, report_revision: revision },
        idempotencyKey,
      );
      followUpdates();
      return confirmation;
    },
    [view.id, revision, followUpdates],
  );
  const confirmEnabled = CASE_FILE_FEATURES.stepConfirmation || isMockApi;

  const generate = () => caseFile.generate(report?.land_id ?? null);
  const unread = countUnread(docs.documents, report?.updated_at ?? report?.generated_at ?? null);
  const rerun =
    caseFile.state.status === 'job' && unread > 0
      ? {
          count: unread,
          loading: caseFile.starting,
          disabled: busy,
          onRerun: () => {
            setTab('agent');
            generate();
          },
        }
      : null;
  const send = (text: string) => {
    setTab('agent');
    chat.send(text);
    requestAnimationFrame(() => bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight }));
  };
  const addFiles = (files: FileList) => {
    docs.upload(files);
    setTab('agent');
  };

  return (
    <SourceContext.Provider value={sources}>
      <Card aria-label={TEXTS.caseFile.title} className={styles.card}>
        <header className={styles.head}>
          <div className={styles.titles}>
            <h2 className={styles.title}>{TEXTS.caseFile.title}</h2>
            <span className={styles.meta}>
              {view.name}
              {jobStatus && (
                <StatusPill
                  tone={JOB_TONES[jobStatus]}
                  label={TEXTS.caseFile.jobStatus[jobStatus]}
                />
              )}
            </span>
          </div>
          {caseFile.state.status === 'job' && (
            <Button
              size="sm"
              icon={<RotateCw aria-hidden />}
              loading={caseFile.starting}
              disabled={busy}
              aria-label={TEXTS.caseFile.regenerate}
              onClick={generate}
            >
              <span className={styles.regenerateLabel}>{TEXTS.caseFile.regenerate}</span>
            </Button>
          )}
          <IconButton label={TEXTS.caseFile.close} icon={<X aria-hidden />} onClick={onClose} />
        </header>
        {isMockApi && report?.generated_by !== 'pregenerated' && (
          <p className={styles.notice}>{TEXTS.caseFile.mockNotice}</p>
        )}
        <Tabs
          label={TEXTS.caseFile.tabsLabel}
          className={styles.tabs}
          value={tab}
          onChange={setTab}
          options={[
            { id: 'agent', label: TEXTS.caseFile.tabs.agent },
            { id: 'route', label: TEXTS.caseFile.tabs.route },
            { id: 'report', label: TEXTS.caseFile.tabs.report },
            {
              id: 'documents',
              label: TEXTS.caseFile.tabs.documents,
              count: docs.documents.length || undefined,
            },
          ]}
        />
        <div ref={bodyRef} className={styles.body} role="tabpanel">
          {tab === 'agent' && (
            <AssistantTab
              state={caseFile.state}
              report={routeView?.report ?? null}
              documents={docs.documents}
              messages={chat.messages}
              starting={caseFile.starting}
              startFailed={caseFile.startFailed}
              onGenerate={generate}
              onRetry={caseFile.reload}
              onFiles={(files) => docs.upload(files)}
            />
          )}
          {tab === 'report' &&
            (report ? (
              <ReportSummary report={report} />
            ) : (
              <p className={section.hint}>{TEXTS.caseFile.reportPending}</p>
            ))}
          {tab === 'route' &&
            (routeView ? (
              <ProcedureRoute
                report={routeView.report}
                briefingStale={routeView.changed}
                documents={docs.documents}
                onUpload={(files, stepId) => docs.upload(files, stepId)}
                onConfirm={confirmEnabled ? confirmStep : undefined}
              />
            ) : (
              <p className={section.hint}>{TEXTS.caseFile.reportPending}</p>
            ))}
          {tab === 'documents' && (
            <DocumentsPane
              documents={docs.documents}
              loadFailed={docs.loadFailed}
              rerun={rerun}
              stepLabel={stepLabel}
              onFiles={addFiles}
              onRemove={docs.remove}
              onReload={docs.refresh}
            />
          )}
        </div>
        {(CASE_FILE_FEATURES.agentChat || isMockApi) && (
          <Composer sending={chat.sending} onSend={send} onFiles={addFiles} />
        )}
      </Card>
    </SourceContext.Provider>
  );
};
