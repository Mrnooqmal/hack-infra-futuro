import type { AgentRun } from '@hif/contracts';

export type AgentRunStep = AgentRun['steps'][number];
export type AgentRunStatus = AgentRun['status'];
export type NewStep = Omit<AgentRunStep, 'order' | 'at'>;

export interface UsageDelta {
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
}

export interface AgentRunIdentity {
  id: string;
  report_id: string;
  settlement_id: string;
  land_id: string | null;
  model: string;
  limits: AgentRun['limits'];
}

export interface AgentRunRecorder {
  addStep: (step: NewStep) => AgentRunStep;
  countToolCall: () => void;
  addUsage: (delta: UsageDelta) => void;
  limitReached: () => boolean;
  markLimitRefusal: () => void;
  limitRefused: () => boolean;
  finish: (status: Exclude<AgentRunStatus, 'running'>) => AgentRun;
  snapshot: () => AgentRun;
}

export interface RecorderOptions {
  now: () => Date;
  onChange?: (run: AgentRun) => void;
}

const emptyUsage = (): AgentRun['usage'] => ({
  tool_calls: 0,
  input_tokens: 0,
  output_tokens: 0,
  cost_usd: 0,
});

const copyOf = (run: AgentRun): AgentRun => structuredClone(run);

const overLimit = ({ usage, limits }: AgentRun): boolean =>
  usage.tool_calls >= limits.max_tool_calls || usage.cost_usd >= limits.max_cost_usd;

export const createAgentRunRecorder = (
  identity: AgentRunIdentity,
  { now, onChange }: RecorderOptions,
): AgentRunRecorder => {
  const run: AgentRun = {
    ...identity,
    status: 'running',
    usage: emptyUsage(),
    steps: [],
    started_at: now().toISOString(),
    finished_at: null,
  };
  const notify = (): void => onChange?.(copyOf(run));
  let refusedByLimit = false;

  return {
    addStep: (step) => {
      const recorded = { ...step, order: run.steps.length, at: now().toISOString() };
      run.steps.push(recorded);
      notify();
      return recorded;
    },
    countToolCall: () => {
      run.usage.tool_calls += 1;
    },
    addUsage: (delta) => {
      run.usage.input_tokens += delta.input_tokens;
      run.usage.output_tokens += delta.output_tokens;
      run.usage.cost_usd += delta.cost_usd;
    },
    limitReached: () => overLimit(run),
    markLimitRefusal: () => {
      refusedByLimit = true;
    },
    limitRefused: () => refusedByLimit,
    finish: (status) => {
      run.status = status;
      run.finished_at = now().toISOString();
      notify();
      return copyOf(run);
    },
    snapshot: () => copyOf(run),
  };
};
