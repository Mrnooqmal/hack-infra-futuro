import type { ReactNode } from 'react';
import styles from './EmptyState.module.css';

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: 'neutral' | 'error';
};

export const EmptyState = ({ title, description, action, tone = 'neutral' }: EmptyStateProps) => (
  <div className={styles.root} role={tone === 'error' ? 'alert' : undefined}>
    <p className={[styles.title, styles[tone]].join(' ')}>{title}</p>
    {description && <p className={styles.description}>{description}</p>}
    {action}
  </div>
);
