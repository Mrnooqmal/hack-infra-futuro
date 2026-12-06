import { X } from 'lucide-react';
import { Card, EmptyState, IconButton } from '../ui';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from './format';
import type { SettlementView } from './settlementModel';
import styles from './AgentPanel.module.css';

type AgentPanelProps = {
  view: SettlementView | null;
  onClose: () => void;
};

export const AgentPanel = ({ view, onClose }: AgentPanelProps) => (
  <Card aria-label={TEXTS.map.agent.title} className={styles.card}>
    <div className={styles.head}>
      <span className={styles.text}>
        <h2 className={styles.title}>{TEXTS.map.agent.title}</h2>
        {view && <span className={styles.meta}>{view.name}</span>}
      </span>
      <IconButton
        variant="secondary"
        label={TEXTS.map.agent.close}
        icon={<X aria-hidden />}
        onClick={onClose}
      />
    </div>
    <div className={styles.body}>
      <EmptyState
        title={TEXTS.map.agent.emptyTitle}
        description={fillTemplate(TEXTS.map.agent.emptyBody, { name: view?.name ?? '' })}
      />
    </div>
  </Card>
);
