import { TEXTS } from '../../constants/texts';
import type { ChatMessage } from '../../hooks/useAgentChat';
import type { CaseFileState } from '../../hooks/useCaseFile';
import { Button, EmptyState, ErrorState, Spinner } from '../ui';
import { AgentSteps } from './AgentSteps';
import { Conversation } from './Conversation';
import { RunMeter } from './RunMeter';
import section from './section.module.css';
import styles from './AgentTab.module.css';

type AgentTabProps = {
  state: CaseFileState;
  messages: ChatMessage[];
  starting: boolean;
  onGenerate: () => void;
  onRetry: () => void;
};

const RunView = ({ state }: { state: Extract<CaseFileState, { status: 'job' }> }) => {
  const { job, run } = state;
  const working = job.status === 'pending' || job.status === 'running';
  return (
    <section className={section.section}>
      <h3 className={section.heading}>{TEXTS.caseFile.activityTitle}</h3>
      {job.status === 'failed' && <p className={styles.alert}>{TEXTS.caseFile.jobFailed}</p>}
      {run?.status === 'stopped_by_limit' && (
        <p className={styles.alert}>{TEXTS.caseFile.stoppedByLimit}</p>
      )}
      {run && <RunMeter run={run} />}
      <AgentSteps steps={run?.steps ?? []} working={working} />
    </section>
  );
};

const StateView = ({ state, starting, onGenerate, onRetry }: Omit<AgentTabProps, 'messages'>) => {
  if (state.status === 'loading') {
    return (
      <div role="status" className={styles.status}>
        <Spinner />
        <span>{TEXTS.caseFile.loading}</span>
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <ErrorState
        title={TEXTS.caseFile.errorTitle}
        description={TEXTS.caseFile.errorBody}
        retryLabel={TEXTS.caseFile.retry}
        onRetry={onRetry}
      />
    );
  }
  if (state.status === 'empty') {
    return (
      <EmptyState
        title={TEXTS.caseFile.emptyTitle}
        description={TEXTS.caseFile.emptyBody}
        action={
          <Button variant="primary" loading={starting} onClick={onGenerate}>
            {TEXTS.caseFile.generate}
          </Button>
        }
      />
    );
  }
  return <RunView state={state} />;
};

export const AgentTab = ({ messages, ...stateProps }: AgentTabProps) => (
  <div className={styles.tab}>
    <StateView {...stateProps} />
    {messages.length > 0 && (
      <section className={section.section}>
        <h3 className={section.heading}>{TEXTS.caseFile.conversationTitle}</h3>
        <Conversation messages={messages} />
      </section>
    )}
  </div>
);
