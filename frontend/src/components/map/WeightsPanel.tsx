import { X } from 'lucide-react';
import { TEXTS } from '../../constants/texts';
import { Card, IconButton } from '../ui';
import { RankingWeights } from './RankingWeights';
import { useRanking } from './rankingContext';
import { RobustnessNote } from './RobustnessNote';
import type { SettlementView } from './settlementModel';
import styles from '../decision/DecisionPanel.module.css';
import own from './WeightsPanel.module.css';

const T = TEXTS.map.weights;

type WeightsPanelProps = {
  view: SettlementView;
  onClose: () => void;
};

export const WeightsPanel = ({ view, onClose }: WeightsPanelProps) => {
  const { weights } = useRanking();
  return (
    <Card aria-label={T.title} className={styles.card}>
      <header className={styles.head}>
        <div className={styles.titles}>
          <h2 className={styles.title}>{T.title}</h2>
          <span className={styles.meta}>{view.name}</span>
        </div>
        <IconButton label={T.close} icon={<X aria-hidden />} onClick={onClose} />
      </header>
      <div className={styles.body}>
        <div className={own.content}>
          <RankingWeights />
          <RobustnessNote candidates={view.candidates} weights={weights} />
        </div>
      </div>
    </Card>
  );
};
