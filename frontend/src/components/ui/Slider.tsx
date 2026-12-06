import { useId, type CSSProperties } from 'react';
import styles from './Slider.module.css';

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueText: string;
  hint?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
};

export const Slider = ({
  label,
  value,
  min,
  max,
  step,
  valueText,
  hint,
  disabled = false,
  onChange,
}: SliderProps) => {
  const id = useId();
  const hintId = `${id}-hint`;
  const fill = max === min ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <div className={styles.field}>
      <div className={styles.head}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        <output htmlFor={id} className={styles.value}>
          {valueText}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className={styles.range}
        style={{ '--slider-fill': `${fill}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={valueText}
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
};
