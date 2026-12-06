import type { Report } from '@hif/contracts';
import { isFocusLayout } from '../../config';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import type { ChatMessage } from '../../hooks/useAgentChat';
import type { CaseFileState } from '../../hooks/useCaseFile';
import { fillTemplate } from '../map/format';
import { FileUpload } from '../ui';
import { AgentTab, RunView } from './AgentTab';
import { AssistantSummary } from './AssistantSummary';
import { AssistantSuggestions } from './AssistantSuggestions';
import { AssistantSummaryBar } from './AssistantSummaryBar';
import { AssistantThread } from './AssistantThread';
import type { DocumentEntry } from './documentModel';
import section from './section.module.css';
import styles from './AssistantTab.module.css';

const T = TEXTS.caseFile.assistant;
const BYTES_PER_MB = 1024 * 1024;

type AssistantTabProps = {
  state: CaseFileState;
  report: Report | null;
  documents: DocumentEntry[];
  messages: ChatMessage[];
  starting: boolean;
  startFailed: boolean;
  onGenerate: () => void;
  onRetry: () => void;
  onFiles: (files: FileList) => void;
  onAsk?: (question: string) => void;
};

export const AssistantTab = ({
  state,
  report,
  documents,
  messages,
  onFiles,
  onAsk,
  ...agentProps
}: AssistantTabProps) => {
  if (state.status !== 'job' || !report) {
    return <AgentTab state={state} messages={messages} {...agentProps} />;
  }
  if (isFocusLayout) {
    return (
      <div className={[styles.tab, styles.focusTab].join(' ')}>
        <AssistantSummaryBar report={report} />
        <AssistantThread report={report} messages={messages} documents={documents} />
        {messages.length === 0 && (
          <AssistantSuggestions report={report} onAsk={onAsk} onFiles={onFiles} />
        )}
        <details className={styles.details}>
          <summary className={styles.summary}>{T.howItWorked}</summary>
          <RunView state={state} />
        </details>
      </div>
    );
  }
  return (
    <div className={styles.tab}>
      <AssistantSummary report={report} />
      <FileUpload
        title={T.dropTitle}
        description={fillTemplate(T.dropBody, {
          size: DOCUMENT_UPLOAD.maxSizeBytes / BYTES_PER_MB,
        })}
        buttonLabel={T.chooseFiles}
        accept={DOCUMENT_UPLOAD.accept}
        onFiles={onFiles}
      />
      <section className={section.section}>
        <h3 className={section.heading}>{T.threadTitle}</h3>
        <AssistantThread report={report} messages={messages} documents={documents} />
      </section>
      <details className={styles.details}>
        <summary className={styles.summary}>{T.howItWorked}</summary>
        <RunView state={state} />
      </details>
    </div>
  );
};
