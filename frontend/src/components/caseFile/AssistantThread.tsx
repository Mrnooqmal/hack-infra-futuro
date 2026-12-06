import type { Report } from '@hif/contracts';
import { FileText } from 'lucide-react';
import type { ReactNode } from 'react';
import { TEXTS } from '../../constants/texts';
import type { ChatMessage } from '../../hooks/useAgentChat';
import { stepsForDocument, summarize } from '../../services/caseFileAssistant';
import { fillTemplate } from '../map/format';
import { Spinner } from '../ui';
import { buildThread, type ThreadItem } from './assistantThread';
import { isInProgress, type DocumentEntry } from './documentModel';
import { agentNote } from './agentNote';
import { documentsOf } from './AssistantSummary';
import { DocumentObservations } from './DocumentObservations';
import { SourceRefs } from './SourceRefs';
import styles from './Conversation.module.css';

const T = TEXTS.caseFile.assistant;
const C = TEXTS.caseFile;

const nameOf = (doc: DocumentEntry) => doc.fileName ?? C.documentUnnamed;

const reasonOf = (doc: DocumentEntry) =>
  doc.problem ? C.documentProblems[doc.problem] : (doc.serverMessage ?? C.documentFailed);

const documentLines = (doc: DocumentEntry, report: Report): string[] => {
  const name = nameOf(doc);
  if (doc.problem || doc.status === 'failed') {
    return [fillTemplate(T.failed, { name, reason: reasonOf(doc) })];
  }
  if (isInProgress(doc)) return [fillTemplate(T.received, { name })];
  const review = doc.review;
  if (!review) return [fillTemplate(T.noVerdict, { name })];
  if (review.verdict === 'unidentified') return [fillTemplate(T.unidentified, { name })];
  const steps = stepsForDocument(report, review.step_ids);
  const person = review.items.filter(
    (item) => item.check === 'person' && item.result === 'not_checked',
  ).length;
  return [
    fillTemplate(T.classified, { name, type: review.title ?? C.evidence.unknownType }),
    ...(review.identified_by === 'agent' ? [agentNote(review.identification_note)] : []),
    steps.length > 0
      ? fillTemplate(T.goesTo, {
          steps: steps
            .map((step) => fillTemplate(T.nextStep, { order: step.order, title: step.title }))
            .join(', '),
        })
      : T.noStepInRoute,
    fillTemplate(T.verdict, { verdict: C.verdict.verdicts[review.verdict].toLowerCase() }),
    ...review.items
      .filter((item) => item.result === 'mismatch')
      .map((item) =>
        fillTemplate(T.mismatch, {
          requirement: item.requirement.charAt(0).toLowerCase() + item.requirement.slice(1),
          expected: String(item.expected ?? ''),
          found: String(item.found ?? ''),
        }),
      ),
    ...steps.map((step) =>
      fillTemplate(step.status_note?.document_id === doc.documentId ? T.stepNow : T.stepKept, {
        order: step.order,
        status: C.routeStatus[step.status].toLowerCase(),
      }),
    ),
    ...(person > 0 ? [fillTemplate(T.personItems, { n: person })] : []),
  ];
};

const batchLines = (docs: DocumentEntry[], report: Report): string[] => {
  const unidentified = docs.filter(
    (doc) => !doc.review || doc.review.verdict === 'unidentified',
  ).length;
  const summary = summarize(report);
  const missing = summary.pending.map((pending) =>
    pending.documents.length > 0
      ? `${pending.step.title} (${documentsOf(pending)})`
      : pending.step.title,
  );
  return [
    fillTemplate(T.batch, {
      n: docs.length,
      classified: docs.length - unidentified,
      unidentified,
    }),
    missing.length > 0 ? fillTemplate(T.batchMissing, { items: missing.join('; ') }) : T.batchDone,
  ];
};

type AgentBubbleProps = { lines: string[]; working?: boolean; children?: ReactNode };

const AgentBubble = ({ lines, working = false, children }: AgentBubbleProps) => (
  <li className={[styles.message, styles.agent].join(' ')}>
    <span className={styles.author}>{C.agentName}</span>
    <p className={[styles.text, working && styles.working].filter(Boolean).join(' ')}>
      {working && <Spinner size="sm" />}
      <span>{lines.join('\n')}</span>
    </p>
    {children}
  </li>
);

const UploadBubble = ({ doc }: { doc: DocumentEntry }) => (
  <li className={[styles.message, styles.user].join(' ')}>
    <span className={styles.author}>{C.you}</span>
    <p className={[styles.text, styles.file].join(' ')}>
      <FileText className={styles.fileIcon} aria-hidden />
      <span className={styles.fileName}>{nameOf(doc)}</span>
    </p>
  </li>
);

const MessageItem = ({ message }: { message: ChatMessage }) => (
  <li className={[styles.message, styles[message.role]].join(' ')}>
    <span className={styles.author}>{message.role === 'user' ? C.you : C.agentName}</span>
    <p className={styles.text}>
      {message.status === 'pending' ? (
        <span className={styles.pending}>
          <Spinner size="sm" />
          {C.answerPending}
        </span>
      ) : message.status === 'failed' ? (
        <span className={styles.failed}>{C.answerFailed}</span>
      ) : (
        <>
          {message.text} <SourceRefs ids={message.sourceIds} />
        </>
      )}
    </p>
  </li>
);

const Item = ({ item, report }: { item: ThreadItem; report: Report }) => {
  if (item.kind === 'message') return <MessageItem message={item.message} />;
  if (item.kind === 'upload') return <UploadBubble doc={item.doc} />;
  if (item.kind === 'batch') return <AgentBubble lines={batchLines(item.docs, report)} />;
  return (
    <AgentBubble lines={documentLines(item.doc, report)} working={isInProgress(item.doc)}>
      <DocumentObservations doc={item.doc} report={report} />
    </AgentBubble>
  );
};

type AssistantThreadProps = {
  report: Report;
  messages: ChatMessage[];
  documents: DocumentEntry[];
};

export const AssistantThread = ({ report, messages, documents }: AssistantThreadProps) => {
  const thread = buildThread(messages, documents);
  if (thread.length === 0) return <p className={styles.author}>{T.threadEmpty}</p>;
  return (
    <ol className={styles.messages} aria-live="polite">
      {thread.map((item) => (
        <Item key={item.key} item={item} report={report} />
      ))}
    </ol>
  );
};
