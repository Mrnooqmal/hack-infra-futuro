import { useMemo, useState } from 'react';
import { MapScreen } from '../components/map/MapScreen';
import { listCommunes } from '../components/map/settlementModel';
import { DEFAULT_COMMUNE } from '../constants/map';
import { TEXTS } from '../constants/texts';
import { useMapData } from '../hooks/useMapData';
import { AppLayout } from '../layouts/AppLayout';

const ignoreNavigation = () => undefined;

export const MapPage = () => {
  const { state, retry } = useMapData();
  const [commune, setCommune] = useState(DEFAULT_COMMUNE);
  const [query, setQuery] = useState('');
  const communes = useMemo(
    () => (state.status === 'ready' ? listCommunes(state.data.settlements) : [DEFAULT_COMMUNE]),
    [state],
  );
  const changeCommune = (next: string) => {
    setCommune(next);
    setQuery('');
  };

  return (
    <AppLayout
      activeId="map"
      onNavigate={ignoreNavigation}
      crumbs={[{ label: TEXTS.breadcrumbs.home }, { label: commune }, { label: TEXTS.map.title }]}
      communes={communes}
      commune={commune}
      onCommuneChange={changeCommune}
      search={query}
      onSearchChange={setQuery}
    >
      <MapScreen
        state={state}
        onRetry={retry}
        commune={commune}
        query={query}
        onQueryChange={setQuery}
      />
    </AppLayout>
  );
};
