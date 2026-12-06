import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { ToolError } from '@anthropic-ai/sdk/lib/tools/ToolError';
import type { z } from 'zod/v4';
import type { AgentRunRecorder, AgentRunStep } from '../agent-run-recorder';
import { renderSources } from '../external-content';
import type { LegalResearchPort } from '../legal-research-port';
import type { CapturedSource, SourceRegistry } from '../source-registry';

export interface ToolContext {
  port: LegalResearchPort;
  registry: SourceRegistry;
  recorder: AgentRunRecorder;
  now: () => Date;
}

export interface ResearchToolSpec<Schema extends z.ZodObject> {
  name: string;
  description: string;
  inputSchema: Schema;
  kind: Extract<AgentRunStep['kind'], 'tool_call' | 'read_document'>;
  fetchSources: (input: z.infer<Schema>, context: ToolContext) => Promise<CapturedSource[]>;
  describe: (input: z.infer<Schema>, found: number) => string;
  describeFailure: (input: z.infer<Schema>) => string;
}

const LIMIT_MESSAGE = 'Se alcanzó el límite de llamadas o de gasto de esta ejecución.';

const recordStep = (
  context: ToolContext,
  spec: { name: string; kind: AgentRunStep['kind'] },
  input: Record<string, unknown>,
  outcome: Pick<AgentRunStep, 'summary' | 'source_ids' | 'result'>,
): void => {
  context.recorder.addStep({ kind: spec.kind, tool: spec.name, input, ...outcome });
};

export const researchTool = <Schema extends z.ZodObject>(
  spec: ResearchToolSpec<Schema>,
  context: ToolContext,
) =>
  betaZodTool({
    name: spec.name,
    description: spec.description,
    inputSchema: spec.inputSchema,
    run: async (input) => {
      if (context.recorder.limitReached()) {
        throw new ToolError(LIMIT_MESSAGE);
      }
      context.recorder.countToolCall();
      const fields = input as Record<string, unknown>;
      try {
        const sources = (await spec.fetchSources(input, context)).map(context.registry.capture);
        recordStep(context, spec, fields, {
          summary: spec.describe(input, sources.length),
          source_ids: sources.map((source) => source.id),
          result: 'ok',
        });
        return renderSources(sources);
      } catch {
        const summary = spec.describeFailure(input);
        recordStep(context, spec, fields, { summary, source_ids: [], result: 'error' });
        throw new ToolError(summary);
      }
    },
  });
