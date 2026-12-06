export interface QuotaLimits {
  per_run_limit: number;
  total_limit: number;
}

export interface LiveQuota {
  tryAcquire: (units: number, usedTotal: number) => boolean;
  usedInRun: () => number;
}

export const createLiveQuota = (limits: QuotaLimits): LiveQuota => {
  let usedInRun = 0;
  return {
    tryAcquire: (units, usedTotal) => {
      if (usedInRun + units > limits.per_run_limit || usedTotal + units > limits.total_limit) {
        return false;
      }
      usedInRun += units;
      return true;
    },
    usedInRun: () => usedInRun,
  };
};
