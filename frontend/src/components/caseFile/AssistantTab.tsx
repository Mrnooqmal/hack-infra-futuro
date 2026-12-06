import type { Report } from '@hif/contracts';
import { Lightbulb } from 'lucide-react';
import { useState } from 'react';
import { isFocusLayout } from '../../config';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import type { ChatMessage } from '../../hooks/useAgentChat';
import type { CaseFileState } from '../../hooks/useCaseFile';
import { fillTemplate } from '../map/format';
import { Button, FileUpload } from '../ui';
import { AgentTab, RunView } from './AgentTab';
import { AssistantSummary } from './AssistantSummary';
import { AssistantSuggestions } from './AssistantSuggestions';
import { AssistantSummaryBar } from './AssistantSummaryBar';
import { AssistantThread } from './AssistantThread';
import type { DocumentEntry } from './documentModel';
import section from './section.module.css';
import styles from './AssistantTab.module.css';

const T = TEXTS.caseFile.assistant;
const F = TEXTS.caseFile.focus;

const hasActivity = (messages: ChatMessage[], documents: DocumentEntry[]) =>
  messages.length > 0 || documents.some((doc) => doc.key !== doc.documentId);

type FocusAssistantProps = {
  state: Extract<CaseFileState, { status: 'job' }>;
  report: Report;
  documents: DocumentEntry[];
  messages: ChatMessage[];
  onFiles: (files: FileList) => void;
  onAsk?: (question: string) => void;
};

const FocusAssistant = ({
  state,
  report,
  documents,
  messages,
  onFiles,
  onAsk,
}: FocusAssistantProps) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const active = hasActivity(messages, documents);
  const ask = (question: string) => {
    setShowSuggestions(false);
    onAsk?.(question);
  };
  return (
    <div className={[styles.tab, styles.focusTab].join(' ')}>
      <AssistantSummaryBar report={report} />
      <AssistantThread report={report} messages={messages} documents={documents} />
      {active && (
        <div>
          <Button
            size="sm"
            variant="ghost"
            icon={<Lightbulb aria-hidden />}
            aria-expanded={showSuggestions}
            onClick={() => setShowSuggestions((open) => !open)}
          >
            {showSuggestions ? F.suggestionsHide : F.suggestionsShow}
          </Button>
        </div>
      )}
      {(!active || showSuggestions) && (
        <AssistantSuggestions report={report} onAsk={onAsk && ask} onFiles={onFiles} />
      )}
      <details className={styles.details}>
        <summary className={styles.summary}>{T.howItWorked}</summary>
        <RunView state={state} />
      </details>
    </div>
  );
};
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
      <FocusAssistant
        state={state}
        report={report}
        documents={documents}
        messages={messages}
        onFiles={onFiles}
        onAsk={onAsk}
      />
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
