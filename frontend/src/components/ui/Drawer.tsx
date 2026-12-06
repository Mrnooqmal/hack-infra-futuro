import { useEffect, type ReactNode } from 'react';
import styles from './Drawer.module.css';

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  closeLabel: string;
  children: ReactNode;
};

export const Drawer = ({ open, onClose, closeLabel, children }: DrawerProps) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={styles.root}>
      <button type="button" aria-label={closeLabel} className={styles.scrim} onClick={onClose} />
      <div className={styles.panel}>{children}</div>
    </div>
  );
};
