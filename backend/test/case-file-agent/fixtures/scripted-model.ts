import Anthropic from '@anthropic-ai/sdk';

type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> };

export interface ScriptedTurn {
  content: Block[];
  stop_reason: 'end_turn' | 'tool_use' | 'max_tokens' | 'refusal';
  stop_details?: { type: 'refusal'; category: string | null; explanation: string | null };
  usage?: { input_tokens: number; output_tokens: number };
}

export interface ScriptedModel {
  client: Anthropic;
  requests: Array<{ messages: Array<{ role: string; content: unknown }> }>;
}

const DEFAULT_USAGE = { input_tokens: 1_000, output_tokens: 100 };

const messageBody = (turn: ScriptedTurn, index: number) => ({
  id: `msg_ficticio_${index}`,
  type: 'message',
  role: 'assistant',
  model: 'claude-opus-5-5',
  content: turn.content,
  stop_reason: turn.stop_reason,
  stop_sequence: null,
  stop_details: turn.stop_details ?? null,
  usage: {
    ...(turn.usage ?? DEFAULT_USAGE),
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
  },
});

export const toolUse = (id: string, name: string, input: Record<string, unknown>): Block => ({
  type: 'tool_use',
  id,
  name,
  input,
});

export const scriptedModel = (turns: ScriptedTurn[]): ScriptedModel => {
  const requests: ScriptedModel['requests'] = [];
  const fetch = async (_url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    requests.push(JSON.parse(String(init?.body)));
    const turn = turns[requests.length - 1];
    if (!turn) {
      throw new Error(`No scripted turn for request ${requests.length}`);
    }
    return new Response(JSON.stringify(messageBody(turn, requests.length)), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  return { client: new Anthropic({ apiKey: 'clave-ficticia', fetch, maxRetries: 0 }), requests };
};
