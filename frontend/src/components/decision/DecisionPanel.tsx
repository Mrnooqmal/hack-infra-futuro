import { X } from 'lucide-react';
import { TEXTS } from '../../constants/texts';
import type { SettlementView } from '../map/settlementModel';
import { Card, IconButton } from '../ui';
import { DecisionForm } from './DecisionSection';
import styles from './DecisionPanel.module.css';

const T = TEXTS.decision;

type DecisionPanelProps = {
  view: SettlementView;
  onClose: () => void;
};

export const DecisionPanel = ({ view, onClose }: DecisionPanelProps) => (
  <Card aria-label={T.title} className={styles.card}>
    <header className={styles.head}>
      <div className={styles.titles}>
        <h2 className={styles.title}>{T.title}</h2>
        <span className={styles.meta}>{view.name}</span>
      </div>
      <IconButton label={T.close} icon={<X aria-hidden />} onClick={onClose} />
    </header>
    <div className={styles.body}>
      {view.rulesVersion && (
        <DecisionForm view={view} rulesVersion={view.rulesVersion} onCancel={onClose} />
      )}
    </div>
  </Card>
);
