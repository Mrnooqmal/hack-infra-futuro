import { useMemo, useState } from 'react';
import { MapScreen } from '../components/map/MapScreen';
import { listCommunes } from '../components/map/settlementModel';
import { DEFAULT_COMMUNE } from '../constants/map';
import { TEXTS } from '../constants/texts';
import { useMapData } from '../hooks/useMapData';
import { AppLayout } from '../layouts/AppLayout';

export const MapPage = () => {
  const { state, retry } = useMapData();
  const [commune, setCommune] = useState(DEFAULT_COMMUNE);
  const [query, setQuery] = useState('');
  const [homeKey, setHomeKey] = useState(0);
  const communes = useMemo(
    () => (state.status === 'ready' ? listCommunes(state.data.settlements) : [DEFAULT_COMMUNE]),
    [state],
  );
  const goHome = () => {
    setQuery('');
    setHomeKey((key) => key + 1);
    window.scrollTo({ top: 0 });
  };
  const changeCommune = (next: string) => {
    setCommune(next);
    setQuery('');
  };

  return (
    <AppLayout
      activeId="map"
      onNavigate={goHome}
      onHome={goHome}
      crumbs={[
        { label: TEXTS.breadcrumbs.home, onSelect: goHome },
        { label: commune, onSelect: goHome },
        { label: TEXTS.map.title },
      ]}
      communes={communes}
      commune={commune}
      onCommuneChange={changeCommune}
      search={query}
      onSearchChange={setQuery}
    >
      <MapScreen
        key={homeKey}
        state={state}
        onRetry={retry}
        commune={commune}
        query={query}
        onQueryChange={setQuery}
      />
    </AppLayout>
  );
};
