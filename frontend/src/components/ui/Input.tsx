import type { InputHTMLAttributes, ReactNode } from 'react';
import styles from './Input.module.css';

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'size'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon?: ReactNode;
  variant?: 'light' | 'onDark';
  size?: 'md' | 'lg';
};

export const Input = ({
  label,
  value,
  onChange,
  icon,
  variant = 'light',
  size = 'md',
  className,
  ...rest
}: InputProps) => (
  <label
    className={[styles.field, styles[variant], styles[size], className].filter(Boolean).join(' ')}
  >
    {icon && <span className={styles.icon}>{icon}</span>}
    <span className="visually-hidden">{label}</span>
    <input
      className={styles.input}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      {...rest}
    />
  </label>
);
