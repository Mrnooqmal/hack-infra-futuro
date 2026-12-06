import type { StatusTone } from '../ui';
import styles from './Swatch.module.css';

type SwatchProps = {
  kind: 'settlement' | 'landEligible' | 'landDiscarded' | 'landCandidate';
  tone?: StatusTone;
};

export const Swatch = ({ kind, tone = 'neutral' }: SwatchProps) => (
  <span
    aria-hidden
    className={[styles.swatch, styles[kind], kind === 'settlement' && styles[tone]]
      .filter(Boolean)
      .join(' ')}
  />
);
