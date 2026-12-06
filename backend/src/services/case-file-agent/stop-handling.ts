import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { RUN_MESSAGES } from '../../constants/case-file-agent-messages';
import type { AgentRunRecorder, AgentRunStatus } from './agent-run-recorder';

export interface StopOutcome {
  status: Exclude<AgentRunStatus, 'running' | 'completed'>;
  summary: string;
}

const exceedsCost = (recorder: AgentRunRecorder): boolean => {
  const { usage, limits } = recorder.snapshot();
  return usage.cost_usd >= limits.max_cost_usd;
};

export const stopOutcome = (
  message: BetaMessage,
  recorder: AgentRunRecorder,
): StopOutcome | null => {
  if (message.stop_reason === 'max_tokens') {
    return {
      status: 'failed',
      summary: RUN_MESSAGES.maxTokens,
    };
  }
  if (message.stop_reason === 'refusal') {
    return {
      status: 'failed',
      summary: RUN_MESSAGES.refusal(message.stop_details?.category ?? null),
    };
  }
  if (exceedsCost(recorder)) {
    return {
      status: 'stopped_by_limit',
      summary: RUN_MESSAGES.limitReached,
    };
  }
  return null;
};
