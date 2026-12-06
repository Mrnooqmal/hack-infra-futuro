import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { CASE_FILE_TOOL_NAMES } from '../../constants/case-file-agent';
import { RUN_MESSAGES } from '../../constants/case-file-agent-messages';
import type { AgentRunRecorder, AgentRunStatus } from './agent-run-recorder';

export interface StopOutcome {
  status: Exclude<AgentRunStatus, 'running' | 'completed'>;
  summary: string;
}

const researchCallsIn = (message: BetaMessage): number =>
  message.content.filter(
    (block) => block.type === 'tool_use' && block.name !== CASE_FILE_TOOL_NAMES.deliverReport,
  ).length;

const exceedsLimits = (
  message: BetaMessage,
  recorder: AgentRunRecorder,
  maxToolCalls: number,
): boolean => {
  const { usage, limits } = recorder.snapshot();
  const pending = researchCallsIn(message);
  return (
    usage.cost_usd >= limits.max_cost_usd ||
    (pending > 0 && usage.tool_calls + pending > maxToolCalls)
  );
};

export const stopOutcome = (
  message: BetaMessage,
  recorder: AgentRunRecorder,
  maxToolCalls: number,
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
  if (exceedsLimits(message, recorder, maxToolCalls)) {
    return {
      status: 'stopped_by_limit',
      summary: RUN_MESSAGES.limitReached,
    };
  }
  return null;
};
