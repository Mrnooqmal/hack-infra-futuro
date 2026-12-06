import { Card, ErrorState, Spinner } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { AsyncState } from '../../hooks/useAsync';
import type { MapData } from '../../hooks/useMapData';
import { MapView } from './MapView';
import styles from './MapScreen.module.css';

type MapScreenProps = {
  state: AsyncState<MapData>;
  onRetry: () => void;
  commune: string;
  query: string;
  onQueryChange: (value: string) => void;
  onOpen?: (id: string) => void;
};

export const MapScreen = ({ state, onRetry, ...viewProps }: MapScreenProps) => {
  if (state.status === 'loading') {
    return (
      <div role="status" className={styles.status}>
        <Spinner />
        <span>{TEXTS.map.loading}</span>
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className={styles.status}>
        <Card>
          <ErrorState
            title={TEXTS.map.loadErrorTitle}
            description={TEXTS.map.loadErrorBody}
            retryLabel={TEXTS.map.retry}
            onRetry={onRetry}
          />
        </Card>
      </div>
    );
  }
  return <MapView key={viewProps.commune} data={state.data} {...viewProps} />;
};
