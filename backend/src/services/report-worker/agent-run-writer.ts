import type { AgentRun } from '@hif/contracts';
import { checkContract } from '../../schemas/contracts';

export interface AgentRunWriter {
  onChange: (run: AgentRun) => void;
  flush: () => Promise<void>;
  close: () => void;
}

export const createAgentRunWriter = (save: (run: AgentRun) => Promise<void>): AgentRunWriter => {
  let pending: Promise<void> = Promise.resolve();
  let firstFailure: unknown;
  let closed = false;

  const saveChecked = async (run: AgentRun): Promise<void> => {
    const check = checkContract('agent-run', run);
    if (!check.valid) {
      throw new Error(
        `Agent run ${run.id} breaks agent-run.schema.json: ${check.errors.join('; ')}`,
      );
    }
    await save(run);
  };

  return {
    onChange: (run) => {
      if (closed) {
        return;
      }
      pending = pending
        .then(() => saveChecked(run))
        .catch((error: unknown) => {
          firstFailure ??= error;
        });
    },
    flush: async () => {
      await pending;
      if (firstFailure !== undefined) {
        throw firstFailure;
      }
    },
    close: () => {
      closed = true;
    },
  };
};
