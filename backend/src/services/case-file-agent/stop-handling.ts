import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { AgentRunRecorder, AgentRunStatus } from './agent-run-recorder';

export interface StopOutcome {
  status: Exclude<AgentRunStatus, 'running' | 'completed'>;
  summary: string;
}

const toolCallsIn = (message: BetaMessage): number =>
  message.content.filter((block) => block.type === 'tool_use').length;

const refusalSummary = (message: BetaMessage): string => {
  const category = message.stop_details?.category;
  const detail = category ? ` (categoría ${category})` : '';
  return `El modelo rechazó continuar${detail}. La ficha queda sin capa legal del agente.`;
};

const exceedsLimits = (
  message: BetaMessage,
  recorder: AgentRunRecorder,
  maxToolCalls: number,
): boolean => {
  const run = recorder.snapshot();
  const pending = toolCallsIn(message);
  return recorder.limitReached() || (pending > 0 && run.usage.tool_calls + pending > maxToolCalls);
};

export const stopOutcome = (
  message: BetaMessage,
  recorder: AgentRunRecorder,
  maxToolCalls: number,
): StopOutcome | null => {
  if (message.stop_reason === 'max_tokens') {
    return {
      status: 'failed',
      summary:
        'La respuesta del modelo se cortó por llegar al máximo de tokens. No se ejecutaron sus herramientas.',
    };
  }
  if (message.stop_reason === 'refusal') {
    return { status: 'failed', summary: refusalSummary(message) };
  }
  if (exceedsLimits(message, recorder, maxToolCalls)) {
    return {
      status: 'stopped_by_limit',
      summary:
        'Se alcanzó el límite de llamadas o de gasto. El agente se detuvo antes de terminar.',
    };
  }
  return null;
};
