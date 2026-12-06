import { describe, expect, it } from 'vitest';
import { loadAgentConfig } from '../../src/config/agent';

const ENV = {
  ANTHROPIC_MODEL_REPORT: 'claude-opus-5-5',
  ANTHROPIC_MODEL_EXTRACT: 'claude-haiku-5-5',
  ANTHROPIC_API_KEY_PARAMETER_NAME: '/hif/dev/anthropic-key-ficticia',
  ANTHROPIC_BASE_URL: 'https://proxy.ficticio.example',
  AGENT_EFFORT: 'medium',
  AGENT_MAX_TOOL_CALLS: '20',
  AGENT_MAX_COST_USD: '1.5',
  AGENT_MAX_TOKENS: '16000',
};

describe('agent config', () => {
  it('reads typed values from the environment', () => {
    expect(loadAgentConfig(ENV)).toMatchObject({
      reportModel: 'claude-opus-5-5',
      effort: 'medium',
      maxToolCalls: 20,
      maxCostUsd: 1.5,
      maxTokens: 16_000,
    });
  });

  it('names the missing variable', () => {
    expect(() => loadAgentConfig({ ...ENV, AGENT_MAX_COST_USD: '' })).toThrow('AGENT_MAX_COST_USD');
  });

  it('rejects an unknown effort level', () => {
    expect(() => loadAgentConfig({ ...ENV, AGENT_EFFORT: 'extreme' })).toThrow('AGENT_EFFORT');
  });

  it('rejects a non-integer tool call limit', () => {
    expect(() => loadAgentConfig({ ...ENV, AGENT_MAX_TOOL_CALLS: '2.5' })).toThrow(
      'AGENT_MAX_TOOL_CALLS',
    );
  });
});
