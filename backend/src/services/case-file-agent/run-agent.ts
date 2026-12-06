import Anthropic from '@anthropic-ai/sdk';
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { AgentRun, Source } from '@hif/contracts';
import type { AgentConfig } from '../../config/agent';
import {
  CASE_FILE_TOOL_NAMES,
  MAX_DELIVERY_ATTEMPTS,
  MAX_STEP_SUMMARY_CHARS,
} from '../../constants/case-file-agent';
import { DRAFT_MESSAGES, RUN_MESSAGES } from '../../constants/case-file-agent-messages';
import { checkContract } from '../../schemas/contracts';
import { createAgentRunRecorder, type AgentRunRecorder } from './agent-run-recorder';
import { checkCitations } from './citation-validator';
import type { DraftFacts } from './draft-facts';
import { draftTemplateFor } from './drafts';
import { renderSources } from './external-content';
import type { LegalResearchPort } from './legal-research-port';
import { createSourceRegistry, type SourceRegistry } from './source-registry';
import { stopOutcome, type StopOutcome } from './stop-handling';
import {
  deliverReportTool,
  type CaseFileDelivery,
  type ProcedureRoute,
} from './tools/deliver-report';
import { buildLegalTools } from './tools/legal-tools';
import { priceFor, usageDelta, type ModelPrice } from './usage-cost';

export type CaseContext = Record<string, unknown>;

export interface AvailableNorm {
  norm_id: string;
  title: string;
}

export interface AvailableDocument {
  slug: string;
  title: string;
}

export interface CaseFileInput {
  run_id: string;
  report_id: string;
  settlement_id: string;
  land_id: string | null;
  case_context: CaseContext;
  route: ProcedureRoute | null;
  locked_step_orders?: number[];
  known_sources: Source[];
  available_norms: AvailableNorm[];
  available_documents: AvailableDocument[];
  draft_facts?: DraftFacts;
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
  delivery: CaseFileDelivery | null;
  sources: Source[];
}

interface Session {
  input: CaseFileInput;
  deps: CaseFileDeps;
  registry: SourceRegistry;
  recorder: AgentRunRecorder;
  price: ModelPrice;
  delivery: CaseFileDelivery | null;
}

const NO_DELIVERY: StopOutcome = { status: 'failed', summary: RUN_MESSAGES.noDelivery };

const LIMIT_WITHOUT_DELIVERY: StopOutcome = {
  status: 'stopped_by_limit',
  summary: RUN_MESSAGES.limitReached,
};

const API_FAILURE: StopOutcome = { status: 'failed', summary: RUN_MESSAGES.apiFailure };

const UNEXPECTED_FAILURE: StopOutcome = {
  status: 'failed',
  summary: RUN_MESSAGES.unexpectedFailure,
};

const routeForModel = (route: ProcedureRoute | null, lockedOrders: number[]) =>
  route && {
    template_id: route.template_id,
    steps: route.steps.map(
      ({
        order,
        title,
        requirement,
        responsible,
        legal_basis_source_ids,
        status,
        evidence_source_ids,
      }) => ({
        order,
        title,
        requirement,
        responsible,
        legal_basis_source_ids,
        ...(lockedOrders.includes(order)
          ? { system_status: status, system_evidence_source_ids: evidence_source_ids }
          : {}),
      }),
    ),
  };

const draftNotice = (route: ProcedureRoute | null): string => {
  const template = draftTemplateFor(route);
  return template ? DRAFT_MESSAGES.notice(template.title) : DRAFT_MESSAGES.noDraft;
};

const userMessage = (input: CaseFileInput, maxToolCalls: number): string =>
  [
    RUN_MESSAGES.researchBudget(maxToolCalls),
    RUN_MESSAGES.caseIntro,
    JSON.stringify(
      {
        settlement_id: input.settlement_id,
        land_id: input.land_id,
        ...input.case_context,
        procedure_route: routeForModel(input.route, input.locked_step_orders ?? []),
      },
      null,
      2,
    ),
    RUN_MESSAGES.knownSourcesIntro,
    renderSources(input.known_sources),
    RUN_MESSAGES.availableNorms(input.available_norms),
    RUN_MESSAGES.availableDocuments(input.available_documents),
    draftNotice(input.route),
  ].join('\n');

const recordPlanText = (message: BetaMessage, recorder: AgentRunRecorder): void => {
  message.content.forEach((block) => {
    if (block.type === 'text' && block.text.trim()) {
      recorder.addStep({
        kind: 'plan',
        summary: block.text.trim().slice(0, MAX_STEP_SUMMARY_CHARS),
        tool: null,
        input: null,
        source_ids: [],
        result: 'ok',
      });
    }
  });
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

const tools = (session: Session) => [
  ...buildLegalTools({
    port: session.deps.port,
    registry: session.registry,
    recorder: session.recorder,
    now: session.deps.now,
  }),
  deliverReportTool({
    registry: session.registry,
    recorder: session.recorder,
    route: session.input.route,
    lockedStepOrders: session.input.locked_step_orders ?? [],
    reportId: session.input.report_id,
    draftFacts: session.input.draft_facts ?? {},
    onDelivered: (delivery) => {
      session.delivery = delivery;
    },
  }),
];

const toolRunnerParams = (session: Session) => ({
  model: session.deps.config.reportModel,
  max_tokens: session.deps.config.maxTokens,
  max_iterations: session.deps.config.maxToolCalls + MAX_DELIVERY_ATTEMPTS + 1,
  thread: false as const,
  thinking: { type: 'adaptive' as const },
  output_config: { effort: session.deps.config.effort },
  cache_control: { type: 'ephemeral' as const },
  system: session.deps.systemPrompt,
  tools: tools(session),
  messages: [
    {
      role: 'user' as const,
      content: userMessage(session.input, session.deps.config.maxToolCalls),
    },
  ],
});

const requestsDelivery = (message: BetaMessage): boolean =>
  message.content.some(
    (block) => block.type === 'tool_use' && block.name === CASE_FILE_TOOL_NAMES.deliverReport,
  );

const drive = async (session: Session): Promise<AgentRun> => {
  const runner = session.deps.client.beta.messages.toolRunner(toolRunnerParams(session));
  for await (const message of runner) {
    session.recorder.addUsage(usageDelta(message.usage, session.price));
    if (session.delivery) {
      return session.recorder.finish('completed');
    }
    recordPlanText(message, session.recorder);
    const outcome = stopOutcome(message, session.recorder);
    if (outcome) {
      return recordOutcome(session.recorder, outcome);
    }
    if (requestsDelivery(message)) {
      await runner.generateToolResponse();
    }
    if (session.delivery) {
      return session.recorder.finish('completed');
    }
  }
  if (session.delivery) {
    return session.recorder.finish('completed');
  }
  return recordOutcome(
    session.recorder,
    session.recorder.limitRefused() ? LIMIT_WITHOUT_DELIVERY : NO_DELIVERY,
  );
};

const startSession = (input: CaseFileInput, deps: CaseFileDeps): Session => {
  const registry = createSourceRegistry();
  input.known_sources.forEach(registry.capture);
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
  return {
    input,
    deps,
    registry,
    recorder,
    price: priceFor(deps.config.reportModel),
    delivery: null,
  };
};

export const runCaseFileAgent = async (
  input: CaseFileInput,
  deps: CaseFileDeps,
): Promise<CaseFileResult> => {
  const session = startSession(input, deps);
  const run = await drive(session).catch((error: unknown) => {
    if (error instanceof Anthropic.APIError) {
      return recordOutcome(session.recorder, API_FAILURE);
    }
    recordOutcome(session.recorder, UNEXPECTED_FAILURE);
    throw error;
  });
  const delivered = run.status === 'completed' ? session.delivery : null;
  return {
    run: assertValidRun(run),
    delivery: delivered,
    sources: citableSources(session.registry),
  };
};
