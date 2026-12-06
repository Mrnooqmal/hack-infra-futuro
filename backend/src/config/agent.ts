import { AGENT_EFFORT_LEVELS } from '../constants/case-file-agent';

export type AgentEffort = (typeof AGENT_EFFORT_LEVELS)[number];

export interface AgentConfig {
  reportModel: string;
  extractModel: string;
  apiKeyParameterName: string;
  baseUrl: string;
  effort: AgentEffort;
  maxToolCalls: number;
  maxCostUsd: number;
  maxTokens: number;
}

const AGENT_KEYS = [
  'ANTHROPIC_MODEL_REPORT',
  'ANTHROPIC_MODEL_EXTRACT',
  'ANTHROPIC_API_KEY_PARAMETER_NAME',
  'ANTHROPIC_BASE_URL',
  'AGENT_EFFORT',
  'AGENT_MAX_TOOL_CALLS',
  'AGENT_MAX_COST_USD',
  'AGENT_MAX_TOKENS',
] as const;

type AgentKey = (typeof AGENT_KEYS)[number];

const readKeys = (env: NodeJS.ProcessEnv): Record<AgentKey, string> => {
  const missing = AGENT_KEYS.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  }
  return Object.fromEntries(AGENT_KEYS.map((key) => [key, env[key] as string])) as Record<
    AgentKey,
    string
  >;
};

const positiveNumber = (key: AgentKey, raw: string, integer: boolean): number => {
  const value = Number(raw);
  const valid = Number.isFinite(value) && value > 0 && (!integer || Number.isInteger(value));
  if (!valid) {
    throw new Error(`${key} must be a positive ${integer ? 'integer' : 'number'}`);
  }
  return value;
};

const effortLevel = (raw: string): AgentEffort => {
  const level = AGENT_EFFORT_LEVELS.find((candidate) => candidate === raw);
  if (!level) {
    throw new Error(`AGENT_EFFORT must be one of ${AGENT_EFFORT_LEVELS.join(', ')}`);
  }
  return level;
};

export const loadAgentConfig = (env: NodeJS.ProcessEnv = process.env): AgentConfig => {
  const values = readKeys(env);
  return {
    reportModel: values.ANTHROPIC_MODEL_REPORT,
    extractModel: values.ANTHROPIC_MODEL_EXTRACT,
    apiKeyParameterName: values.ANTHROPIC_API_KEY_PARAMETER_NAME,
    baseUrl: values.ANTHROPIC_BASE_URL,
    effort: effortLevel(values.AGENT_EFFORT),
    maxToolCalls: positiveNumber('AGENT_MAX_TOOL_CALLS', values.AGENT_MAX_TOOL_CALLS, true),
    maxCostUsd: positiveNumber('AGENT_MAX_COST_USD', values.AGENT_MAX_COST_USD, false),
    maxTokens: positiveNumber('AGENT_MAX_TOKENS', values.AGENT_MAX_TOKENS, true),
  };
};
