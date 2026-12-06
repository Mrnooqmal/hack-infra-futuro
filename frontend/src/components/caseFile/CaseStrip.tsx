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

export const CheckChips = ({ title, checks }: { title: string; checks: SettlementCheck[] }) =>
  checks.length > 0 ? (
    <section className={styles.group}>
      <h3 className={styles.groupTitle}>{title}</h3>
      <ul className={styles.chips}>
        {checks.map((check) => (
          <li key={check.label} title={`${check.label}: ${check.value}`}>
            <StatusPill
              tone={CHECK_TONES[check.kind]}
              label={fillTemplate(T.checkChip, { label: check.short, value: check.value })}
            />
          </li>
        ))}
      </ul>
    </section>
  ) : null;

export const CaseStrip = ({ view, onBack }: { view: SettlementView; onBack: () => void }) => (
  <aside className={styles.strip} aria-label={T.stripLabel}>
    <div className={styles.top}>
      <Button
        size="sm"
        variant="ghost"
        icon={<ArrowLeft aria-hidden />}
        aria-label={T.back}
        onClick={onBack}
      >
        <span className={styles.backLabel}>{T.back}</span>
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
      <CheckChips title={T.soilTitle} checks={view.landChecks} />
      <CheckChips title={T.risksTitle} checks={view.riskChecks} />
    </div>
  </aside>
);
