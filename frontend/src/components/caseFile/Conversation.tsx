import { TEXTS } from '../../constants/texts';
import type { ChatMessage } from '../../hooks/useAgentChat';
import { Spinner } from '../ui';
import { SourceRefs } from './SourceRefs';
import styles from './Conversation.module.css';

type ConversationProps = {
  messages: ChatMessage[];
};

const MessageBody = ({ message }: { message: ChatMessage }) => {
  if (message.status === 'pending') {
    return (
      <span className={styles.pending}>
        <Spinner size="sm" />
        {TEXTS.caseFile.answerPending}
      </span>
    );
  }
  if (message.status === 'failed') {
    return <span className={styles.failed}>{TEXTS.caseFile.answerFailed}</span>;
  }
  return (
    <>
      {message.text} <SourceRefs ids={message.sourceIds} />
    </>
  );
};

export const Conversation = ({ messages }: ConversationProps) => (
  <ol className={styles.messages} aria-live="polite">
    {messages.map((message) => (
      <li key={message.id} className={[styles.message, styles[message.role]].join(' ')}>
        <span className={styles.author}>
          {message.role === 'user' ? TEXTS.caseFile.you : TEXTS.caseFile.agentName}
        </span>
        <p className={styles.text}>
          <MessageBody message={message} />
        </p>
      </li>
    ))}
  </ol>
);
