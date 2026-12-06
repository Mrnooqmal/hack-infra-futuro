import { Layers, Maximize2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Button, Card, Checkbox, ErrorState, Popover, StatusPill } from '../ui';
import { TEXTS } from '../../constants/texts';
import type { LandCollection } from '../../services/api/staticData';
import { MapCanvas } from './MapCanvas';
import type { LayerKey } from './mapLayers';
import { REC_TONE, type SettlementView } from './settlementModel';
import { Swatch } from './Swatch';
import styles from './MapPanel.module.css';

type MapPanelProps = {
  settlements: SettlementView[];
  visibleIds: Set<string>;
  lands: LandCollection;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onShowDetail: () => void;
  onOpen?: (id: string) => void;
  className?: string;
};

const LEGEND_RECS = ['stay', 'relocate', 'insufficient_information', 'pending'] as const;

const LayersMenu = ({
  layers,
  onToggle,
}: {
  layers: Record<LayerKey, boolean>;
  onToggle: (key: LayerKey) => void;
}) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Popover
      open={open}
      onClose={close}
      align="end"
      role="group"
      label={TEXTS.map.layersHint}
      trigger={
        <Button
          icon={<Layers aria-hidden className={styles.icon} />}
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((value) => !value)}
        >
          {TEXTS.map.layersLabel}
        </Button>
      }
    >
      <span className={styles.menuHint}>{TEXTS.map.layersHint}</span>
      {(Object.keys(layers) as LayerKey[]).map((key) => (
        <Checkbox
          key={key}
          label={TEXTS.map.layerNames[key]}
          checked={layers[key]}
          onChange={() => onToggle(key)}
        />
      ))}
    </Popover>
  );
};

const Legend = () => (
  <ul aria-label={TEXTS.map.legendTitle} className={styles.legend}>
    {LEGEND_RECS.map((rec) => (
      <li key={rec} className={styles.legendItem}>
        <Swatch kind="settlement" tone={REC_TONE[rec]} />
        {TEXTS.map.recs[rec]}
      </li>
    ))}
    <li className={styles.legendItem}>
      <Swatch kind="landEligible" />
      {TEXTS.map.legendEligible}
    </li>
    <li className={styles.legendItem}>
      <Swatch kind="landDiscarded" />
      {TEXTS.map.legendDiscarded}
    </li>
    <li className={styles.legendItem}>
      <Swatch kind="landCandidate" />
      {TEXTS.map.legendCandidate}
    </li>
    <li className={[styles.legendItem, styles.legendNote].join(' ')}>{TEXTS.map.legendSize}</li>
  </ul>
);

const SelectionSheet = ({
  view,
  onShowDetail,
  onOpen,
}: {
  view: SettlementView;
  onShowDetail: () => void;
  onOpen?: (id: string) => void;
}) => (
  <div className={styles.sheet}>
    <div className={styles.sheetHead}>
      <span className={styles.sheetText}>
        <span className={styles.sheetName}>{view.name}</span>
        <span className={styles.sheetMeta}>{view.householdsText}</span>
      </span>
      <StatusPill tone={view.tone} label={view.recLabel} />
    </div>
    <div className={styles.sheetActions}>
      <Button stretch onClick={onShowDetail}>
        {TEXTS.map.seeDetail}
      </Button>
      {onOpen && (
        <Button variant="primary" stretch onClick={() => onOpen(view.id)}>
          {TEXTS.map.open}
        </Button>
      )}
    </div>
  </div>
);

export const MapPanel = ({
  settlements,
  visibleIds,
  lands,
  selectedId,
  onSelect,
  onShowDetail,
  onOpen,
  className,
}: MapPanelProps) => {
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    settlements: true,
    lands: true,
  });
  const [expanded, setExpanded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const handleLoadError = useCallback(() => setLoadFailed(true), []);
  const selected = settlements.find((view) => view.id === selectedId);
  const toggleLayer = (key: LayerKey) =>
    setLayers((current) => ({ ...current, [key]: !current[key] }));

  return (
    <Card
      aria-label={TEXTS.map.mapTitle}
      className={[styles.card, className].filter(Boolean).join(' ')}
    >
      <div className={styles.head}>
        <h2 className={styles.title}>{TEXTS.map.mapTitle}</h2>
        <div className={styles.actions}>
          <LayersMenu layers={layers} onToggle={toggleLayer} />
          <Button
            icon={<Maximize2 aria-hidden className={styles.icon} />}
            aria-label={TEXTS.map.expand}
            onClick={() => setExpanded(true)}
          >
            <span className={styles.hideBelowSm}>{TEXTS.map.expand}</span>
          </Button>
        </div>
      </div>
      <div className={[styles.frame, expanded && styles.expanded].filter(Boolean).join(' ')}>
        {loadFailed ? (
          <ErrorState title={TEXTS.map.mapLoadError} />
        ) : (
          <MapCanvas
            settlements={settlements}
            visibleIds={visibleIds}
            lands={lands}
            layers={layers}
            selectedId={selectedId}
            onSelect={onSelect}
            onLoadError={handleLoadError}
          />
        )}
        {expanded && (
          <div className={styles.collapse}>
            <Button onClick={() => setExpanded(false)}>{TEXTS.map.collapse}</Button>
          </div>
        )}
        {selected && <SelectionSheet view={selected} onShowDetail={onShowDetail} onOpen={onOpen} />}
      </div>
      <Legend />
    </Card>
  );
};
