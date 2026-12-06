import { Button } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { SettlementView } from './settlementModel';
import styles from './SettlementDetail.module.css';

type SettlementDetailProps = {
  view: SettlementView;
  onOpen?: (id: string) => void;
};

export const SettlementDetail = ({ view, onOpen }: SettlementDetailProps) => (
  <div className={styles.detail}>
    <div className={styles.block}>
      <span className={styles.heading}>{TEXTS.map.currentLand}</span>
      <dl className={styles.checks}>
        {view.checks.map((check) => (
          <div key={check.label} className={styles.check}>
            <dt>{check.label}</dt>
            <dd className={styles[check.kind]}>{check.value}</dd>
          </div>
        ))}
      </dl>
    </div>
    <div className={styles.block}>
      <span className={styles.heading}>{TEXTS.map.nearby}</span>
      <span>{view.nearbyText}</span>
      {view.coveredRatio !== null && (
        <span aria-hidden className={styles.coverage}>
          <span className={styles.coverageFill} style={{ width: `${view.coveredRatio * 100}%` }} />
        </span>
      )}
    </div>
    {onOpen && (
      <Button variant="primary" onClick={() => onOpen(view.id)}>
        {TEXTS.map.open}
      </Button>
    )}
  </div>
);
