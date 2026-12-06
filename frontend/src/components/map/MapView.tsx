import { useMemo, useState } from 'react';
import { Card, EmptyState, Tabs, type SelectOption } from '../ui';
import { TEXTS } from '../../constants/texts';
import { isFocusLayout } from '../../config';
import { CaseStrip } from '../caseFile/CaseStrip';
import type { MapData } from '../../hooks/useMapData';
import { DecisionPanel } from '../decision/DecisionPanel';
import { AgentPanel } from './AgentPanel';
import { CoverageBalance } from './CoverageBalance';
import { fillTemplate } from './format';
import { buildLandLayer, indexLands } from './landModel';
import { criteriaWithData } from './ranking';
import { RankingContext } from './rankingContext';
import { useRankingWeights } from '../../hooks/useRankingWeights';
import { MapPanel } from './MapPanel';
import { SettlementList } from './SettlementList';
import { WeightsPanel } from './WeightsPanel';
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

type SidePanel = { kind: 'agent' | 'decision' | 'weights'; id: string };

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
  const [panel, setPanel] = useState<SidePanel | null>(null);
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
  const panelView = views.find((view) => view.id === panel?.id) ?? null;
  const agentView = panel?.kind === 'agent' ? panelView : null;
  const decisionView = panel?.kind === 'decision' ? panelView : null;
  const weightsView = panel?.kind === 'weights' ? panelView : null;
  const summary = data.communeSummaries?.find((item) => item.commune === commune) ?? null;

  const openPanel = (kind: SidePanel['kind']) => (id: string) => {
    setSelectedId(id);
    setPanel({ kind, id });
    setPane('map');
  };
  const openAgent = openPanel('agent');
  const openDecision = openPanel('decision');
  const openWeights = openPanel('weights');
  const closePanel = () => setPanel(null);
  const selectSettlement = (id: string) => {
    setSelectedId(id);
    if (panel?.id !== id) setPanel(null);
  };

  if (isFocusLayout && agentView) {
    return (
      <RankingContext.Provider value={ranking}>
        <div className={[styles.view, styles.focusView].join(' ')}>
          <div className={styles.focus}>
            <CaseStrip view={agentView} onBack={closePanel} />
            <div className={styles.focusMain}>
              <AgentPanel view={agentView} onClose={closePanel} />
            </div>
          </div>
        </div>
      </RankingContext.Provider>
    );
  }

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
        <div className={[styles.layout, panelView && styles.agentOpen].filter(Boolean).join(' ')}>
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
            onDecide={openDecision}
            onTuneWeights={openWeights}
            tuningId={weightsView?.id ?? null}
          />
          <div
            className={[styles.side, pane === 'map' ? undefined : styles.inactive]
              .filter(Boolean)
              .join(' ')}
          >
            <div className={[styles.slot, panelView && styles.mapAway].filter(Boolean).join(' ')}>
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
              className={[styles.slot, !panelView && styles.agentAway].filter(Boolean).join(' ')}
            >
              <AgentPanel view={agentView} onClose={closePanel} />
              {decisionView && (
                <DecisionPanel key={decisionView.id} view={decisionView} onClose={closePanel} />
              )}
              {weightsView && <WeightsPanel view={weightsView} onClose={closePanel} />}
            </div>
          </div>
        </div>
      </div>
    </RankingContext.Provider>
  );
};
