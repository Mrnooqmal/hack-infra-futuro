import type Anthropic from '@anthropic-ai/sdk';
import type { AgentConfig } from '../../config/agent';
import type { LegalResearchPort } from '../case-file-agent/legal-research-port';
import { runCaseFileAgent, type CaseFileInput } from '../case-file-agent/run-agent';
import type { ProcessJobDeps } from './process-report-job';

export interface AgentRunnerOptions {
  config: AgentConfig;
  systemPrompt: string;
  createClient: () => Promise<Anthropic>;
  createPort: () => Promise<LegalResearchPort>;
  now: () => Date;
}

export const restrictToAvailableDocuments = (
  port: LegalResearchPort,
  input: CaseFileInput,
): LegalResearchPort => {
  const { readDocument } = port;
  if (!readDocument) {
    return port;
  }
  const allowed = new Set(input.available_documents.map((document) => document.slug));
  return {
    ...port,
    readDocument: async (slug, query) => {
      if (!allowed.has(slug)) {
        throw new Error(`Document ${slug} is not available for this run`);
      }
      return readDocument(slug, query);
    },
  };
};

export const createAgentRunner =
  (options: AgentRunnerOptions): ProcessJobDeps['runAgent'] =>
  async (input, onRunChange) =>
    runCaseFileAgent(input, {
      client: await options.createClient(),
      config: options.config,
      systemPrompt: options.systemPrompt,
      port: restrictToAvailableDocuments(await options.createPort(), input),
      now: options.now,
      onRunChange,
    });
