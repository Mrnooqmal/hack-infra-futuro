import type Anthropic from '@anthropic-ai/sdk';
import type { AgentConfig } from '../../config/agent';
import type { LegalResearchPort } from '../case-file-agent/legal-research-port';
import { runCaseFileAgent } from '../case-file-agent/run-agent';
import type { ProcessJobDeps } from './process-report-job';

export interface AgentRunnerOptions {
  config: AgentConfig;
  systemPrompt: string;
  createClient: () => Promise<Anthropic>;
  createPort: () => Promise<LegalResearchPort>;
  now: () => Date;
}

export const createAgentRunner =
  (options: AgentRunnerOptions): ProcessJobDeps['runAgent'] =>
  async (input, onRunChange) =>
    runCaseFileAgent(input, {
      client: await options.createClient(),
      config: options.config,
      systemPrompt: options.systemPrompt,
      port: await options.createPort(),
      now: options.now,
      onRunChange,
    });
