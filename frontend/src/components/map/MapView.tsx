import { useMemo, useState } from 'react';
import { Card, EmptyState, Tabs, type SelectOption } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { MapData } from '../../hooks/useMapData';
import { AgentPanel } from './AgentPanel';
import { CoverageBalance } from './CoverageBalance';
import { fillTemplate } from './format';
import { buildLandLayer, indexLands } from './landModel';
import { criteriaWithData } from './ranking';
import { RankingContext } from './rankingContext';
import { useRankingWeights } from '../../hooks/useRankingWeights';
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

export const MapView = ({ data, commune, query, onQueryChange }: MapViewProps) => {
  const [filter, setFilter] = useState(FILTER_ALL);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pane, setPane] = useState<Pane>('map');
  const [agentId, setAgentId] = useState<string | null>(null);
  const weights = useRankingWeights();
  const withData = useMemo(() => criteriaWithData(data.evaluations), [data]);
  const ranking = useMemo(() => ({ ...weights, criteriaWithData: withData }), [weights, withData]);

  const views = useMemo(
    () => buildSettlementViews(data.settlements, data.evaluations, indexLands(data.lands), commune),
    [data, commune],
  );
  const lands = useMemo(() => buildLandLayer(data.lands, commune), [data, commune]);
  const rows = useMemo(
    () => views.filter((view) => matchesFilter(view, filter, query)),
    [views, filter, query],
  );
  const visibleIds = useMemo(() => new Set(rows.map((view) => view.id)), [rows]);
  const agentView = views.find((view) => view.id === agentId) ?? null;
  const summary = data.communeSummaries?.find((item) => item.commune === commune) ?? null;

  const openAgent = (id: string) => {
    setSelectedId(id);
    setAgentId(id);
    setPane('map');
  };
  const closeAgent = () => setAgentId(null);
  const selectSettlement = (id: string) => {
    setSelectedId(id);
    if (agentId !== id) setAgentId(null);
  };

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
    <RankingContext.Provider value={ranking}>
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
            { id: 'list', label: TEXTS.map.tabList, count: rows.length },
          ]}
        />
        <div className={[styles.layout, agentView && styles.agentOpen].filter(Boolean).join(' ')}>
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
            onSelect={selectSettlement}
            onOpen={openAgent}
          />
          <div
            className={[styles.side, pane === 'map' ? undefined : styles.inactive]
              .filter(Boolean)
              .join(' ')}
          >
            <div className={[styles.slot, agentView && styles.mapAway].filter(Boolean).join(' ')}>
              <MapPanel
                settlements={views}
                visibleIds={visibleIds}
                lands={lands}
                selectedId={selectedId}
                onSelect={selectSettlement}
                onShowDetail={() => setPane('list')}
                onOpen={openAgent}
              />
            </div>
            <div
              className={[styles.slot, !agentView && styles.agentAway].filter(Boolean).join(' ')}
            >
              <AgentPanel view={agentView} onClose={closeAgent} />
            </div>
          </div>
        </div>
      </div>
    </RankingContext.Provider>
  );
};
