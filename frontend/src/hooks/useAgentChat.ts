import { useCallback, useState } from 'react';
import { caseFileApi } from '../services/api/caseFile';

export type ChatMessage = {
  id: string;
  role: 'user' | 'agent';
  text: string;
  sourceIds: string[];
  status: 'sent' | 'pending' | 'failed';
  at: number;
};

const newMessage = (role: ChatMessage['role'], text: string, status: ChatMessage['status']) => ({
  id: crypto.randomUUID(),
  role,
  text,
  sourceIds: [],
  status,
  at: Date.now(),
});

export const useAgentChat = (settlementId: string) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);

  const replace = (id: string, patch: Partial<ChatMessage>) =>
    setMessages((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const send = useCallback(
    async (question: string) => {
      const text = question.trim();
      if (!text) return;
      const userMessage = newMessage('user', text, 'sent');
      const reply = newMessage('agent', '', 'pending');
      setMessages((list) => [...list, userMessage, reply]);
      setSending(true);
      try {
        const response = await caseFileApi.askAgent({
          settlement_id: settlementId,
          question: text,
        });
        replace(reply.id, {
          text: response.answer,
          sourceIds: response.source_ids,
          status: 'sent',
        });
      } catch {
        replace(reply.id, { status: 'failed' });
      } finally {
        setSending(false);
      }
    },
    [settlementId],
  );

  return { messages, send, sending };
};
