import { useRef, type ReactNode } from 'react';
import { useDismiss } from '../../hooks/useDismiss';
import styles from './Popover.module.css';

type PopoverProps = {
  open: boolean;
  onClose: () => void;
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  size?: 'sm' | 'md' | 'lg';
  role?: 'menu' | 'dialog' | 'group';
  label?: string;
};

export const Popover = ({
  open,
  onClose,
  trigger,
  children,
  align = 'start',
  size = 'md',
  role = 'menu',
  label,
}: PopoverProps) => {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, onClose);
  return (
    <div ref={ref} className={styles.anchor}>
      {trigger}
      {open && (
        <div
          role={role}
          aria-label={label}
          className={[styles.panel, styles[align], styles[size]].join(' ')}
        >
          {children}
        </div>
      )}
    </div>
  );
};

type MenuItemProps = {
  label: string;
  description?: string;
  checked?: boolean;
  disabled?: boolean;
  onSelect: () => void;
};

export const MenuItem = ({
  label,
  description,
  checked,
  disabled = false,
  onSelect,
}: MenuItemProps) => (
  <button
    type="button"
    role={checked === undefined ? 'menuitem' : 'menuitemradio'}
    aria-checked={checked}
    aria-disabled={disabled || undefined}
    className={styles.item}
    onClick={disabled ? undefined : onSelect}
  >
    <span className={styles.itemLabel}>{label}</span>
    {description && <span className={styles.itemDescription}>{description}</span>}
  </button>
);

export const MenuHeading = ({ children }: { children: ReactNode }) => (
  <span className={styles.heading}>{children}</span>
);
