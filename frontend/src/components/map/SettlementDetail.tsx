import { Button } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { SettlementCheck, SettlementView } from './settlementModel';
import styles from './SettlementDetail.module.css';

type SettlementDetailProps = {
  view: SettlementView;
  onOpen?: (id: string) => void;
};

const CheckList = ({ title, checks }: { title: string; checks: SettlementCheck[] }) => (
  <section>
    <h3 className={styles.heading}>{title}</h3>
    <dl className={styles.list}>
      {checks.map((check) => (
        <div key={check.label} className={styles.row}>
          <dt>{check.label}</dt>
          <dd className={check.kind === 'bad' ? styles.bad : undefined}>{check.value}</dd>
        </div>
      ))}
    </dl>
  </section>
);

export const SettlementDetail = ({ view, onOpen }: SettlementDetailProps) => (
  <div className={styles.detail}>
    <div className={styles.columns}>
      <CheckList title={TEXTS.map.currentLand} checks={view.landChecks} />
      <CheckList title={TEXTS.map.risksTitle} checks={view.riskChecks} />
    </div>
    <section>
      <h3 className={styles.heading}>{TEXTS.map.nearby}</h3>
      <p className={styles.text}>{view.nearbyText}</p>
      {view.coveredRatio !== null && (
        <span aria-hidden className={styles.coverage}>
          <span className={styles.coverageFill} style={{ width: `${view.coveredRatio * 100}%` }} />
        </span>
      )}
    </section>
    {onOpen && (
      <div>
        <Button variant="primary" onClick={() => onOpen(view.id)}>
          {TEXTS.map.open}
        </Button>
      </div>
    )}
  </div>
);
