import { ChevronRight } from 'lucide-react';
import styles from './Breadcrumbs.module.css';

export type Crumb = {
  label: string;
  onSelect?: () => void;
};

type BreadcrumbsProps = {
  items: Crumb[];
};

const CrumbLink = ({ crumb }: { crumb: Crumb }) =>
  crumb.onSelect ? (
    <button type="button" className={styles.link} onClick={crumb.onSelect}>
      {crumb.label}
    </button>
  ) : (
    <span className={styles.static}>{crumb.label}</span>
  );

export const Breadcrumbs = ({ items }: BreadcrumbsProps) => (
  <ol className={styles.list}>
    {items.map((crumb, index) => {
      const isCurrent = index === items.length - 1;
      return (
        <li key={`${crumb.label}-${index}`} className={styles.item}>
          {isCurrent ? (
            <span aria-current="page" className={styles.current}>
              {crumb.label}
            </span>
          ) : (
            <>
              <CrumbLink crumb={crumb} />
              <ChevronRight aria-hidden className={styles.separator} />
            </>
          )}
        </li>
      );
    })}
  </ol>
);
