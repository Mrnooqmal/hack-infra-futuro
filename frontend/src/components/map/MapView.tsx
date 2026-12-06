import { useMemo, useState } from 'react';
import { Card, EmptyState, Tabs, type SelectOption } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { MapData } from '../../hooks/useMapData';
import { CoverageBalance } from './CoverageBalance';
import { fillTemplate } from './format';
import { buildLandLayer } from './landModel';
import { MapPanel } from './MapPanel';
import { SettlementList } from './SettlementList';
import {
  RECOMMENDATIONS,
  buildSettlementViews,
  matchesFilter,
  type SettlementView,
} from './settlementModel';
import styles from './MapView.module.css';

type MapViewProps = {
  data: MapData;
  commune: string;
  query: string;
  onQueryChange: (value: string) => void;
  onOpen?: (id: string) => void;
};

type Pane = 'map' | 'list';

const FILTER_ALL = 'all';

const buildFilterOptions = (views: SettlementView[]): SelectOption[] => [
  { value: FILTER_ALL, label: `${TEXTS.map.filterAll} (${views.length})` },
  ...RECOMMENDATIONS.map((rec) => ({
    value: rec,
    label: `${TEXTS.map.recs[rec]} (${views.filter((view) => view.recommendation === rec).length})`,
  })),
];

export const MapView = ({ data, commune, query, onQueryChange, onOpen }: MapViewProps) => {
  const [filter, setFilter] = useState(FILTER_ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pane, setPane] = useState<Pane>('map');

  const views = useMemo(
    () => buildSettlementViews(data.settlements, data.evaluations, commune),
    [data, commune],
  );
  const lands = useMemo(() => buildLandLayer(data.lands, commune), [data, commune]);
  const rows = useMemo(
    () => views.filter((view) => matchesFilter(view, filter, query)),
    [views, filter, query],
  );
  const visibleIds = useMemo(() => new Set(rows.map((view) => view.id)), [rows]);
  const summary = data.communeSummaries?.find((item) => item.commune === commune) ?? null;

  if (views.length === 0) {
    return (
      <div className={styles.view}>
        <Card>
          <EmptyState title={TEXTS.map.emptyTitle} description={TEXTS.map.emptyBody} />
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.view}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{TEXTS.map.title}</h1>
        <span className={styles.subtitle}>
          {fillTemplate(TEXTS.map.subtitle, { commune, settlements: views.length })}
        </span>
      </div>
      <CoverageBalance summary={summary} />
      <Tabs
        label={TEXTS.map.tabsLabel}
        className={styles.tabs}
        value={pane}
        onChange={setPane}
        options={[
          { id: 'map', label: TEXTS.map.tabMap },
          { id: 'list', label: fillTemplate(TEXTS.map.tabList, { n: rows.length }) },
        ]}
      />
      <div className={styles.layout}>
        <MapPanel
          className={pane === 'map' ? undefined : styles.inactive}
          settlements={views}
          visibleIds={visibleIds}
          lands={lands}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onShowDetail={() => setPane('list')}
          onOpen={onOpen}
        />
        <SettlementList
          className={pane === 'list' ? undefined : styles.inactive}
          rows={rows}
          total={views.length}
          query={query}
          onQueryChange={onQueryChange}
          filter={filter}
          filterOptions={buildFilterOptions(views)}
          onFilterChange={setFilter}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpen={onOpen}
        />
      </div>
    </div>
  );
};
