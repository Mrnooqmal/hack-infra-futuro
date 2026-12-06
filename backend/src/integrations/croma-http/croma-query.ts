import {
  CROMA_MAX_RETRIES,
  CROMA_REQUEST_TIMEOUT_MS,
  CROMA_RETRYABLE_STATUS,
  CROMA_RETRY_BASE_DELAY_MS,
  CROMA_SERVER_ERROR_FLOOR,
} from '../../constants/croma-http';
import { JSON_CONTENT_TYPE } from '../../constants/http';
import type { CromaQuery, CromaReply } from '../croma/legal-research';

export interface CromaQueryOptions {
  baseUrl: string;
  apiKey: string;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const shouldRetry = (status: number): boolean =>
  status === CROMA_RETRYABLE_STATUS || status >= CROMA_SERVER_ERROR_FLOOR;

const parseBody = async (response: Response): Promise<Record<string, unknown> | null> => {
  const text = await response.text();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
};

export const createCromaQuery = (options: CromaQueryOptions): CromaQuery => {
  const send = options.fetch ?? fetch;
  const sleep = options.sleep ?? defaultSleep;

  const attempt = async (route: string, body: object): Promise<Response> =>
    send(`${options.baseUrl}${route}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': JSON_CONTENT_TYPE,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(CROMA_REQUEST_TIMEOUT_MS),
    });

  return async (route, body): Promise<CromaReply> => {
    for (let retry = 0; ; retry += 1) {
      const response = await attempt(route, body);
      if (!shouldRetry(response.status) || retry >= CROMA_MAX_RETRIES) {
        return { status: response.status, cuerpo: await parseBody(response) };
      }
      await sleep(CROMA_RETRY_BASE_DELAY_MS * 2 ** retry);
    }
  };
};
