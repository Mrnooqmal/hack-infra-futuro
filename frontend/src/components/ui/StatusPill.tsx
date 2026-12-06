import styles from './StatusPill.module.css';

export type StatusTone = 'info' | 'warning' | 'neutral' | 'success' | 'danger';

type StatusPillProps = {
  tone: StatusTone;
  label: string;
};

export const StatusPill = ({ tone, label }: StatusPillProps) => (
  <span className={[styles.pill, styles[tone]].join(' ')}>{label}</span>
);
