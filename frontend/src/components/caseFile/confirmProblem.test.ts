import type { ApiError } from '@hif/contracts';
import { describe, expect, it } from 'vitest';
import { ApiRequestError } from '../../services/api/caseFile';
import { problemOf } from './confirmProblem';

const conflict = (code: string) =>
  new ApiRequestError(409, { code, message: code, trace_id: 'test' } satisfies ApiError);

describe('problemOf', () => {
  it('tells a step locked by the risk rule apart from a changed report', () => {
    expect(problemOf(conflict('risk_locked'))).toBe('riskLocked');
    expect(problemOf(conflict('report_changed'))).toBe('changed');
  });

  it('reports a missing endpoint as unavailable and anything else as failed', () => {
    expect(problemOf(new ApiRequestError(404, null))).toBe('unavailable');
    expect(problemOf(new ApiRequestError(500, null))).toBe('failed');
    expect(problemOf(new Error('network'))).toBe('failed');
  });
});
