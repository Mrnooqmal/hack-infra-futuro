import { getConfig } from '../../config/index.ts';
import { CROMA_REQUEST_TIMEOUT_MS, HTTP_OK } from '../../constants/croma.ts';
import { isCached, readCached, writeCached, type CromaResponse } from './cache.ts';
import type { JsonValue } from './python-json.ts';

const parseBody = async (response: Response): Promise<Record<string, unknown> | null> => {
  const text = await response.text();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
};

const requestCroma = async (route: string, body: JsonValue): Promise<CromaResponse> => {
  const { cromaBaseUrl, cromaApiKey } = getConfig();
  const response = await fetch(`${cromaBaseUrl}${route}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cromaApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(CROMA_REQUEST_TIMEOUT_MS),
  });
  return {
    status: response.status,
    cuerpo: await parseBody(response),
    restantes: response.headers.get('X-RateLimit-Remaining'),
    cache: response.headers.get('X-Cache'),
  };
};

export const queryCroma = async (
  route: string,
  body: JsonValue,
  useCache = true,
): Promise<CromaResponse> => {
  if (useCache && isCached(route, body)) {
    return readCached(route, body);
  }
  const response = await requestCroma(route, body);
  if (response.status === HTTP_OK) {
    writeCached(route, body, response);
  }
  return response;
};

export { isCached };
