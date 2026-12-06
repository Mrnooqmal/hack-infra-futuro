import type { CommuneSummary } from '@hif/contracts';
import { Card } from '../ui';
import { BALANCE_TICKS } from '../../constants/map';
import { TEXTS } from '../../constants/texts';
import { fillTemplate, formatNumber } from './format';
import styles from './CoverageBalance.module.css';

type CoverageBalanceProps = {
  summary: CommuneSummary | null;
};

type Tick = {
  value: number;
  position: 'first' | 'middle' | 'last';
  minor: boolean;
};

const buildTicks = (total: number): Tick[] => {
  const ticks: Tick[] = [];
  for (
    let value = 0;
    (total - value) / total >= BALANCE_TICKS.minEndGap;
    value += BALANCE_TICKS.step
  ) {
    const index = value / BALANCE_TICKS.step;
    ticks.push({
      value,
      position: value === 0 ? 'first' : 'middle',
      minor: index % BALANCE_TICKS.minorEvery === 1,
    });
  }
  ticks.push({ value: total, position: 'last', minor: false });
  return ticks;
};

const percent = (part: number, total: number) => `${(part / total) * 100}%`;

const BalanceRuler = ({ covered, total, gap }: { covered: number; total: number; gap: number }) => (
  <>
    <div
      role="img"
      aria-label={fillTemplate(TEXTS.map.balanceAria, {
        capacity: formatNumber(covered),
        total: formatNumber(total),
        gap: formatNumber(gap),
      })}
      className={styles.ruler}
    >
      <span className={styles.covered} style={{ width: percent(covered, total) }} />
    </div>
    <div aria-hidden className={styles.ticks}>
      {buildTicks(total).map((tick) => (
        <span
          key={tick.value}
          className={[styles.tick, styles[tick.position], tick.minor && styles.minor]
            .filter(Boolean)
            .join(' ')}
          style={{ left: percent(tick.value, total) }}
        >
          <span className={styles.tickLine} />
          <span className={styles.tickLabel}>{formatNumber(tick.value)}</span>
        </span>
      ))}
    </div>
  </>
);

export const CoverageBalance = ({ summary }: CoverageBalanceProps) => {
  if (!summary || summary.households === 0) {
    return (
      <Card aria-label={TEXTS.map.balanceLabel} className={styles.card}>
        <p className={styles.missing}>
          <span className={styles.missingTitle}>{TEXTS.map.balanceMissingTitle}</span>
          <span className={styles.hideBelowSm}>{TEXTS.map.balanceMissingBody}</span>
        </p>
      </Card>
    );
  }
  const covered = Math.min(summary.capacity_households, summary.households);
  return (
    <Card aria-label={TEXTS.map.balanceLabel} className={styles.card}>
      <span className={styles.label}>{TEXTS.map.balanceLabel}</span>
      <div className={styles.figures}>
        <p className={styles.figure}>
          <span className={[styles.display, styles.coveredValue].join(' ')}>
            {formatNumber(summary.capacity_households)}
          </span>
          <span className={styles.hideBelowSm}>
            {fillTemplate(TEXTS.map.coveredText, { lands: summary.eligible_lands })}
          </span>
          <span className={styles.hideFromSm}>{TEXTS.map.coveredShort}</span>
        </p>
        <p className={styles.figure}>
          <span className={styles.gapLead}>{TEXTS.map.gapLead}</span>
          <span className={[styles.display, styles.gapValue].join(' ')}>
            {formatNumber(summary.gap_households)}
          </span>
          <span>
            {fillTemplate(TEXTS.map.gapText, { total: formatNumber(summary.households) })}
          </span>
        </p>
      </div>
      <BalanceRuler covered={covered} total={summary.households} gap={summary.gap_households} />
      <span className={styles.source}>{TEXTS.map.balanceSource}</span>
    </Card>
  );
};
