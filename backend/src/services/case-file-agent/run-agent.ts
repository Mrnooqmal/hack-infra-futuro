import Anthropic from '@anthropic-ai/sdk';
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { AgentRun, Source } from '@hif/contracts';
import type { AgentConfig } from '../../config/agent';
import { MAX_STEP_SUMMARY_CHARS } from '../../constants/case-file-agent';
import { RUN_MESSAGES } from '../../constants/case-file-agent-messages';
import { checkContract } from '../../schemas/contracts';
import { createAgentRunRecorder, type AgentRunRecorder } from './agent-run-recorder';
import type { LegalResearchPort } from './legal-research-port';
import { checkCitations } from './citation-validator';
import { createSourceRegistry, type SourceRegistry } from './source-registry';
import { stopOutcome, type StopOutcome } from './stop-handling';
import { buildLegalTools } from './tools/legal-tools';
import { priceFor, usageDelta, type ModelPrice } from './usage-cost';

export type CaseContextValue = string | number | boolean | null;

export interface CaseFileInput {
  run_id: string;
  report_id: string;
  settlement_id: string;
  land_id: string | null;
  case_context: Record<string, CaseContextValue>;
}

export interface CaseFileDeps {
  client: Anthropic;
  config: Pick<AgentConfig, 'reportModel' | 'effort' | 'maxToolCalls' | 'maxCostUsd' | 'maxTokens'>;
  systemPrompt: string;
  port: LegalResearchPort;
  now: () => Date;
  onRunChange?: (run: AgentRun) => void;
}

export interface CaseFileResult {
  run: AgentRun;
  sources: Source[];
}

const NO_DELIVERY: StopOutcome = { status: 'failed', summary: RUN_MESSAGES.noDelivery };

const API_FAILURE: StopOutcome = { status: 'failed', summary: RUN_MESSAGES.apiFailure };

const UNEXPECTED_FAILURE: StopOutcome = {
  status: 'failed',
  summary: RUN_MESSAGES.unexpectedFailure,
};

const userMessage = (input: CaseFileInput): string =>
  [
    RUN_MESSAGES.caseIntro,
    JSON.stringify(
      { settlement_id: input.settlement_id, land_id: input.land_id, ...input.case_context },
      null,
      2,
    ),
  ].join('\n');

const recordPlanText = (message: BetaMessage, recorder: AgentRunRecorder): void => {
  message.content
    .filter((block) => block.type === 'text' && block.text.trim())
    .forEach((block) =>
      recorder.addStep({
        kind: 'plan',
        summary: block.type === 'text' ? block.text.trim().slice(0, MAX_STEP_SUMMARY_CHARS) : '',
        tool: null,
        input: null,
        source_ids: [],
        result: 'ok',
      }),
    );
};

const recordOutcome = (recorder: AgentRunRecorder, outcome: StopOutcome): AgentRun => {
  recorder.addStep({
    kind: 'validation',
    summary: outcome.summary,
    tool: null,
    input: null,
    source_ids: [],
    result: 'error',
  });
  return recorder.finish(outcome.status);
};

const citableSources = (registry: SourceRegistry): Source[] =>
  registry.all().filter((source) => checkCitations([source.id], registry).valid);

const assertValidRun = (run: AgentRun): AgentRun => {
  const check = checkContract('agent-run', run);
  if (!check.valid) {
    throw new Error(`Agent run ${run.id} breaks agent-run.schema.json: ${check.errors.join('; ')}`);
  }
  return run;
};

const toolRunnerParams = (
  input: CaseFileInput,
  deps: CaseFileDeps,
  registry: SourceRegistry,
  recorder: AgentRunRecorder,
) => ({
  model: deps.config.reportModel,
  max_tokens: deps.config.maxTokens,
  max_iterations: deps.config.maxToolCalls + 1,
  thread: false as const,
  thinking: { type: 'adaptive' as const },
  output_config: { effort: deps.config.effort },
  cache_control: { type: 'ephemeral' as const },
  system: deps.systemPrompt,
  tools: buildLegalTools({ port: deps.port, registry, recorder, now: deps.now }),
  messages: [{ role: 'user' as const, content: userMessage(input) }],
});

const drive = async (
  input: CaseFileInput,
  deps: CaseFileDeps,
  registry: SourceRegistry,
  recorder: AgentRunRecorder,
  price: ModelPrice,
): Promise<AgentRun> => {
  const runner = deps.client.beta.messages.toolRunner(
    toolRunnerParams(input, deps, registry, recorder),
  );
  for await (const message of runner) {
    recorder.addUsage(usageDelta(message.usage, price));
    recordPlanText(message, recorder);
    const outcome = stopOutcome(message, recorder, deps.config.maxToolCalls);
    if (outcome) {
      return recordOutcome(recorder, outcome);
    }
  }
  return recordOutcome(recorder, NO_DELIVERY);
};

export const runCaseFileAgent = async (
  input: CaseFileInput,
  deps: CaseFileDeps,
): Promise<CaseFileResult> => {
  const price = priceFor(deps.config.reportModel);
  const registry = createSourceRegistry();
  const recorder = createAgentRunRecorder(
    {
      id: input.run_id,
      report_id: input.report_id,
      settlement_id: input.settlement_id,
      land_id: input.land_id,
      model: deps.config.reportModel,
      limits: { max_tool_calls: deps.config.maxToolCalls, max_cost_usd: deps.config.maxCostUsd },
    },
    { now: deps.now, onChange: deps.onRunChange },
  );
  const run = await drive(input, deps, registry, recorder, price).catch((error: unknown) => {
    if (error instanceof Anthropic.APIError) {
      return recordOutcome(recorder, API_FAILURE);
    }
    recordOutcome(recorder, UNEXPECTED_FAILURE);
    throw error;
  });
  return { run: assertValidRun(run), sources: citableSources(registry) };
};
