import modelPricing from '../../../config/model-pricing.json' with { type: 'json' };
import { TOKENS_PER_MILLION } from '../../constants/case-file-agent';
import type { UsageDelta } from './agent-run-recorder';

export interface ModelPrice {
  input: number;
  output: number;
  cache_write: number;
  cache_read: number;
}

export interface MessageUsage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

const PRICES: Record<string, ModelPrice> = modelPricing.models;

export const priceFor = (model: string): ModelPrice => {
  const price = PRICES[model];
  if (!price) {
    throw new Error(`No price configured for model ${model} in config/model-pricing.json`);
  }
  return price;
};

export const usageDelta = (usage: MessageUsage, price: ModelPrice): UsageDelta => {
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cost =
    usage.input_tokens * price.input +
    usage.output_tokens * price.output +
    cacheWrite * price.cache_write +
    cacheRead * price.cache_read;
  return {
    input_tokens: usage.input_tokens + cacheWrite + cacheRead,
    output_tokens: usage.output_tokens,
    cost_usd: cost / TOKENS_PER_MILLION,
  };
};
