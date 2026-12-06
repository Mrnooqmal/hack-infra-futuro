import { ArrowLeft } from 'lucide-react';
import { TEXTS } from '../../constants/texts';
import { fillTemplate, formatNumber } from '../map/format';
import type { CheckKind, SettlementCheck, SettlementView } from '../map/settlementModel';
import { Button, StatusPill, type StatusTone } from '../ui';
import styles from './CaseStrip.module.css';

const T = TEXTS.caseFile.focus;

const CHECK_TONES: Record<CheckKind, StatusTone> = {
  ok: 'success',
  bad: 'danger',
  unknown: 'neutral',
};

const Checks = ({ title, checks }: { title: string; checks: SettlementCheck[] }) =>
  checks.length > 0 ? (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      <dl className={styles.checks}>
        {checks.map((check) => (
          <div key={check.label} className={styles.check}>
            <dt>{check.label}</dt>
            <dd>
              <StatusPill tone={CHECK_TONES[check.kind]} label={check.value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  ) : null;

export const CaseStrip = ({ view, onBack }: { view: SettlementView; onBack: () => void }) => (
  <aside className={styles.strip} aria-label={T.stripLabel}>
    <div className={styles.top}>
      <Button size="sm" variant="ghost" icon={<ArrowLeft aria-hidden />} onClick={onBack}>
        {T.back}
      </Button>
    </div>
    <div className={styles.identity}>
      <h2 className={styles.name}>{view.name}</h2>
      <div className={styles.meta}>
        <span>{fillTemplate(T.households, { n: formatNumber(view.households) })}</span>
        <StatusPill tone={view.tone} label={view.recLabel} />
      </div>
    </div>
    <div className={styles.details}>
      <Checks title={T.soilTitle} checks={view.landChecks} />
      <Checks title={T.risksTitle} checks={view.riskChecks} />
    </div>
  </aside>
);
