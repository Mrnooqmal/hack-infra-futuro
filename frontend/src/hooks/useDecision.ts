import type { DecisionRecord, DecisionRequest } from '@hif/contracts';
import { useCallback, useRef, useState } from 'react';
import { verifyContentHash } from '../components/decision/contentHash';
import { decisionsApi } from '../services/api/decisions';
import { ApiRequestError } from '../services/api/http';

const HTTP_SERVICE_UNAVAILABLE = 503;

export type DecisionState =
  | { status: 'idle' }
  | { status: 'submitting' }
  | { status: 'registered'; record: DecisionRecord; verified: boolean }
  | { status: 'unavailable'; request: DecisionRequest }
  | { status: 'error' };

export const useDecision = () => {
  const [state, setState] = useState<DecisionState>({ status: 'idle' });
  const keyRef = useRef(crypto.randomUUID());

  const submit = useCallback(async (request: DecisionRequest) => {
    setState({ status: 'submitting' });
    try {
      const created = await decisionsApi.createDecision(request, keyRef.current);
      const record = await decisionsApi.getDecision(created.id);
      setState({ status: 'registered', record, verified: await verifyContentHash(record) });
      keyRef.current = crypto.randomUUID();
    } catch (error) {
      const unavailable =
        error instanceof ApiRequestError && error.status === HTTP_SERVICE_UNAVAILABLE;
      setState(unavailable ? { status: 'unavailable', request } : { status: 'error' });
    }
  }, []);

  const reset = useCallback(() => {
    keyRef.current = crypto.randomUUID();
    setState({ status: 'idle' });
  }, []);

  return { state, submit, reset };
};
