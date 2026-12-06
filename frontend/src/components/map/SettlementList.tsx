import { Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Card, EmptyState, Input, Select, StatusPill, type SelectOption } from '../ui';
import { TEXTS } from '../../constants/texts';
import { fillTemplate } from './format';
import { SettlementDetail } from './SettlementDetail';
import type { SettlementView } from './settlementModel';
import { Swatch } from './Swatch';
import styles from './SettlementList.module.css';

type SettlementListProps = {
  rows: SettlementView[];
  total: number;
  query: string;
  onQueryChange: (value: string) => void;
  filter: string;
  filterOptions: SelectOption[];
  onFilterChange: (value: string) => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onOpen?: (id: string) => void;
  onDecide?: (id: string) => void;
  onTuneWeights?: (id: string) => void;
  tuningId?: string | null;
  className?: string;
};

const SettlementRow = ({
  view,
  selected,
  onSelect,
  onOpen,
  onDecide,
  onTuneWeights,
  tuning,
}: {
  view: SettlementView;
  selected: boolean;
  onSelect: (id: string) => void;
  onOpen?: (id: string) => void;
  onDecide?: (id: string) => void;
  onTuneWeights?: (id: string) => void;
  tuning: boolean;
}) => {
  const itemRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (selected) itemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  return (
    <li ref={itemRef}>
      <button
        type="button"
        className={styles.row}
        aria-expanded={selected}
        onClick={() => onSelect(view.id)}
      >
        <Swatch kind="settlement" tone={view.tone} />
        <span className={styles.rowText}>
          <span className={styles.name}>{view.name}</span>
          <span className={styles.meta}>{view.householdsText}</span>
        </span>
        <StatusPill tone={view.tone} label={view.recLabel} />
      </button>
      {selected && (
        <SettlementDetail
          view={view}
          onOpen={onOpen}
          onDecide={onDecide}
          onTuneWeights={onTuneWeights}
          tuning={tuning}
        />
      )}
    </li>
  );
};

export const SettlementList = ({
  rows,
  total,
  query,
  onQueryChange,
  filter,
  filterOptions,
  onFilterChange,
  selectedId,
  onSelect,
  onOpen,
  onDecide,
  onTuneWeights,
  tuningId = null,
  className,
}: SettlementListProps) => (
  <Card
    aria-label={TEXTS.map.listTitle}
    className={[styles.card, className].filter(Boolean).join(' ')}
  >
    <div className={styles.head}>
      <div className={styles.titleRow}>
        <h2 className={styles.title}>{TEXTS.map.listTitle}</h2>
        <span className={styles.meta}>
          {fillTemplate(TEXTS.map.showing, { n: rows.length, total })}
        </span>
      </div>
      <Input
        type="search"
        label={TEXTS.map.searchLabel}
        placeholder={TEXTS.map.searchPlaceholder}
        value={query}
        onChange={onQueryChange}
        icon={<Search aria-hidden className={styles.icon} />}
      />
      <Select
        label={TEXTS.map.filterLabel}
        options={filterOptions}
        value={filter}
        onChange={onFilterChange}
      />
    </div>
    <div className={styles.body}>
      {rows.length === 0 ? (
        <EmptyState title={TEXTS.map.noResults} />
      ) : (
        <ul className={styles.list}>
          {rows.map((view) => (
            <SettlementRow
              key={view.id}
              view={view}
              selected={view.id === selectedId}
              onSelect={onSelect}
              onOpen={onOpen}
              onDecide={onDecide}
              onTuneWeights={onTuneWeights}
              tuning={view.id === tuningId}
            />
          ))}
        </ul>
      )}
    </div>
  </Card>
);
