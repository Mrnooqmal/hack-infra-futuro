import { isFocusLayout } from '../../config';
import { CheckChips } from '../caseFile/CaseStrip';
import { DecisionSection } from '../decision/DecisionSection';
import { Button } from '../ui';
import { TEXTS } from '../../constants/texts';
import { CandidateList } from './CandidateList';
import type { CoverageView, SettlementCheck, SettlementView } from './settlementModel';
import styles from './SettlementDetail.module.css';

type SettlementDetailProps = {
  view: SettlementView;
  onOpen?: (id: string) => void;
  onDecide?: (id: string) => void;
  onTuneWeights?: (id: string) => void;
  tuning?: boolean;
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

const Coverage = ({ coverage }: { coverage: CoverageView }) => (
  <div className={styles.coverageBlock}>
    <p className={styles.text}>{coverage.text}</p>
    <span role="img" aria-label={coverage.ariaLabel} className={styles.coverage}>
      <span className={styles.coverageFill} style={{ width: `${coverage.ratio * 100}%` }} />
    </span>
    {coverage.note && <p className={styles.note}>{coverage.note}</p>}
  </div>
);

export const SettlementDetail = ({
  view,
  onOpen,
  onDecide,
  onTuneWeights,
  tuning = false,
}: SettlementDetailProps) => (
  <div className={styles.detail}>
    {isFocusLayout && onOpen && (
      <div>
        <Button variant="primary" onClick={() => onOpen(view.id)}>
          {TEXTS.map.open}
        </Button>
      </div>
    )}
    {isFocusLayout ? (
      <div className={styles.columns}>
        <CheckChips title={TEXTS.map.currentLand} checks={view.landChecks} />
        <CheckChips title={TEXTS.map.risksTitle} checks={view.riskChecks} />
      </div>
    ) : (
      <div className={styles.columns}>
        <CheckList title={TEXTS.map.currentLand} checks={view.landChecks} />
        <CheckList title={TEXTS.map.risksTitle} checks={view.riskChecks} />
      </div>
    )}
    <section>
      <h3 className={styles.heading}>{TEXTS.map.nearby}</h3>
      <div className={styles.nearby}>
        <p className={styles.text}>{view.nearbyText}</p>
        {view.coverage && <Coverage coverage={view.coverage} />}
        {view.candidates.length > 0 && !tuning && (
          <CandidateList
            candidates={view.candidates}
            onTuneWeights={onTuneWeights && (() => onTuneWeights(view.id))}
          />
        )}
      </div>
    </section>
    {onDecide && <DecisionSection view={view} onDecide={onDecide} />}
    {!isFocusLayout && onOpen && (
      <div>
        <Button variant="primary" onClick={() => onOpen(view.id)}>
          {TEXTS.map.open}
        </Button>
      </div>
    )}
  </div>
);
