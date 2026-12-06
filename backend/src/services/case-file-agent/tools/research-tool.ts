import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { ToolError } from '@anthropic-ai/sdk/lib/tools/ToolError';
import type { z } from 'zod/v4';
import { RUN_MESSAGES } from '../../../constants/case-file-agent-messages';
import type { AgentRunRecorder, AgentRunStep } from '../agent-run-recorder';
import { renderSources } from '../external-content';
import type { LegalResearchPort } from '../legal-research-port';
import type { CapturedSource, SourceRegistry } from '../source-registry';

const logToolFailure = (tool: string, error: unknown): void =>
  console.error(
    JSON.stringify({
      event: 'case_file_tool_failed',
      tool,
      error: error instanceof Error ? error.name : typeof error,
    }),
  );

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
  describeUnavailable?: (error: unknown, input: z.infer<Schema>) => string | null;
}

const recordStep = (
  context: ToolContext,
  spec: { name: string; kind: AgentRunStep['kind'] },
  input: Record<string, unknown>,
  outcome: Pick<AgentRunStep, 'summary' | 'source_ids' | 'result'>,
): void => {
  context.recorder.addStep({ kind: spec.kind, tool: spec.name, input, ...outcome });
};

const readNow = (fetched: CapturedSource, stored: CapturedSource): CapturedSource =>
  fetched.excerpt?.trim() ? { ...stored, excerpt: fetched.excerpt } : stored;

export const researchTool = <Schema extends z.ZodObject>(
  spec: ResearchToolSpec<Schema>,
  context: ToolContext,
) =>
  betaZodTool({
    name: spec.name,
    description: spec.description,
    inputSchema: spec.inputSchema,
    run: async (input) => {
      const fields = input as Record<string, unknown>;
      if (context.recorder.limitReached()) {
        const summary = RUN_MESSAGES.toolLimitReached;
        recordStep(context, spec, fields, { summary, source_ids: [], result: 'error' });
        context.recorder.markLimitRefusal();
        throw new ToolError(RUN_MESSAGES.toolLimitForModel);
      }
      context.recorder.countToolCall();
      try {
        const fetched = await spec.fetchSources(input, context);
        const sources = fetched.map((source) => readNow(source, context.registry.capture(source)));
        recordStep(context, spec, fields, {
          summary: spec.describe(input, sources.length),
          source_ids: sources.map((source) => source.id),
          result: 'ok',
        });
        return renderSources(sources);
      } catch (error) {
        const unavailable = spec.describeUnavailable?.(error, input) ?? null;
        if (unavailable) {
          recordStep(context, spec, fields, {
            summary: unavailable,
            source_ids: [],
            result: 'error',
          });
          return unavailable;
        }
        logToolFailure(spec.name, error);
        const summary = spec.describeFailure(input);
        recordStep(context, spec, fields, { summary, source_ids: [], result: 'error' });
        throw new ToolError(summary);
      }
    },
  });
