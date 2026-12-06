import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'section' | 'div' | 'article';
};

export const Card = ({ as: Tag = 'section', className, ...rest }: CardProps) => (
  <Tag className={[styles.card, className].filter(Boolean).join(' ')} {...rest} />
);
