import Anthropic from '@anthropic-ai/sdk';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { ANTHROPIC_MAX_RETRIES, ANTHROPIC_TIMEOUT_MS } from '../../constants/anthropic';

export interface AnthropicClientOptions {
  apiKeyParameterName: string;
  baseUrl: string;
}

export const readSecretParameter = async (
  name: string,
  ssm: SSMClient = new SSMClient({}),
): Promise<string> => {
  const { Parameter } = await ssm.send(
    new GetParameterCommand({ Name: name, WithDecryption: true }),
  );
  if (!Parameter?.Value) {
    throw new Error(`Secret parameter ${name} has no value`);
  }
  return Parameter.Value;
};

export const createAnthropicClient = async (options: AnthropicClientOptions): Promise<Anthropic> =>
  new Anthropic({
    apiKey: await readSecretParameter(options.apiKeyParameterName),
    baseURL: options.baseUrl,
    maxRetries: ANTHROPIC_MAX_RETRIES,
    timeout: ANTHROPIC_TIMEOUT_MS,
  });
