import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Spinner } from './Spinner';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  stretch?: boolean;
};

export const Button = ({
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  stretch = false,
  type = 'button',
  children,
  className,
  ...rest
}: ButtonProps) => (
  <button
    type={type}
    className={[styles.button, styles[variant], styles[size], stretch && styles.stretch, className]
      .filter(Boolean)
      .join(' ')}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    {...rest}
  >
    {loading ? <Spinner size="sm" /> : icon}
    {children}
  </button>
);
