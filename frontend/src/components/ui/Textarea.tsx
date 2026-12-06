import type { TextareaHTMLAttributes } from 'react';
import styles from './Textarea.module.css';

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export const Textarea = ({ label, value, onChange, className, ...rest }: TextareaProps) => (
  <label className={[styles.field, className].filter(Boolean).join(' ')}>
    <span className="visually-hidden">{label}</span>
    <textarea
      className={styles.textarea}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      {...rest}
    />
  </label>
);
