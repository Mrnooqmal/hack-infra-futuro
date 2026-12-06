import type { AgentRun } from '@hif/contracts';
import { TEXTS } from '../../constants/texts';
import { LOCALE, fillTemplate } from '../map/format';
import styles from './RunMeter.module.css';

const usdFormat = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

type RunMeterProps = {
  run: AgentRun;
};

export const RunMeter = ({ run }: RunMeterProps) => (
  <dl className={styles.meter}>
    <div className={styles.item}>
      <dt>{TEXTS.caseFile.usageCalls}</dt>
      <dd>
        {fillTemplate(TEXTS.caseFile.usageOf, {
          used: run.usage.tool_calls,
          max: run.limits.max_tool_calls,
        })}
      </dd>
    </div>
    <div className={styles.item}>
      <dt>{TEXTS.caseFile.usageCost}</dt>
      <dd>
        {fillTemplate(TEXTS.caseFile.usageOf, {
          used: usdFormat.format(run.usage.cost_usd),
          max: usdFormat.format(run.limits.max_cost_usd),
        })}
      </dd>
    </div>
    <div className={styles.item}>
      <dt>{TEXTS.caseFile.usageModel}</dt>
      <dd>{run.model}</dd>
    </div>
  </dl>
);
