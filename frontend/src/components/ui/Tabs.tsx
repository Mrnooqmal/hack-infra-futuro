import styles from './Tabs.module.css';

export type TabOption<T extends string> = {
  id: T;
  label: string;
  count?: number;
};

type TabsProps<T extends string> = {
  label: string;
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

export const Tabs = <T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: TabsProps<T>) => (
  <div
    role="tablist"
    aria-label={label}
    className={[styles.tabs, className].filter(Boolean).join(' ')}
  >
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        role="tab"
        aria-selected={option.id === value}
        className={styles.tab}
        onClick={() => onChange(option.id)}
      >
        {option.label}
        {option.count !== undefined && <span className={styles.count}>{option.count}</span>}
      </button>
    ))}
  </div>
);
