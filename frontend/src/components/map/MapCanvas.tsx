import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { IconButton } from '../ui';
import { config } from '../../config';
import { MAP_VIEW } from '../../constants/map';
import { TEXTS } from '../../constants/texts';
import type { LandCollection } from '../../services/api/staticData';
import {
  LAYER_GROUPS,
  LAYER_IDS,
  SOURCE_IDS,
  candidateFilter,
  landLayers,
  settlementLayers,
  toSettlementPoints,
  type LayerKey,
} from './mapLayers';
import type { SettlementView } from './settlementModel';
import styles from './MapCanvas.module.css';

maplibregl.setWorkerUrl(workerUrl);

type MapCanvasProps = {
  settlements: SettlementView[];
  visibleIds: Set<string>;
  lands: LandCollection;
  layers: Record<LayerKey, boolean>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onLoadError: () => void;
};

const useMapInstance = (onLoadError: () => void) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const errorRef = useRef(onLoadError);

  useEffect(() => {
    errorRef.current = onLoadError;
  }, [onLoadError]);

  useEffect(() => {
    if (!containerRef.current) return;
    const instance = new maplibregl.Map({
      container: containerRef.current,
      style: config.mapStyleUrl,
      maxZoom: MAP_VIEW.maxZoom,
      attributionControl: { compact: true },
    });
    instance.addControl(new maplibregl.ScaleControl({}), 'bottom-left');
    let styleReady = false;
    instance.once('style.load', () => {
      styleReady = true;
      setMap(instance);
    });
    instance.on('error', () => {
      if (!styleReady) errorRef.current();
    });
    return () => {
      setMap(null);
      instance.remove();
    };
  }, []);

  return { containerRef, map };
};

const fitToSettlements = (map: MapLibreMap, settlements: SettlementView[]) => {
  if (settlements.length === 0) return;
  const bounds = new maplibregl.LngLatBounds();
  settlements.forEach((view) => bounds.extend(view.center));
  map.fitBounds(bounds, { padding: MAP_VIEW.fitPaddingPx, animate: false });
};

const useDataLayers = (
  map: MapLibreMap | null,
  settlements: SettlementView[],
  visibleIds: Set<string>,
  lands: LandCollection,
) => {
  const points = useMemo(
    () => toSettlementPoints(settlements, visibleIds),
    [settlements, visibleIds],
  );
  const maxHouseholds = useMemo(
    () => Math.max(0, ...settlements.map((view) => view.households)),
    [settlements],
  );

  useEffect(() => {
    if (!map) return;
    const source = map.getSource<GeoJSONSource>(SOURCE_IDS.lands);
    if (source) {
      source.setData(lands);
      return;
    }
    map.addSource(SOURCE_IDS.lands, { type: 'geojson', data: lands });
    landLayers().forEach((layer) => map.addLayer(layer));
  }, [map, lands]);

  useEffect(() => {
    if (!map) return;
    const source = map.getSource<GeoJSONSource>(SOURCE_IDS.settlements);
    if (source) {
      source.setData(points);
      return;
    }
    map.addSource(SOURCE_IDS.settlements, { type: 'geojson', data: points });
    settlementLayers(maxHouseholds).forEach((layer) => map.addLayer(layer));
  }, [map, points, maxHouseholds]);

  useEffect(() => {
    if (map) fitToSettlements(map, settlements);
  }, [map, settlements]);
};

const useLayerVisibility = (map: MapLibreMap | null, layers: Record<LayerKey, boolean>) => {
  useEffect(() => {
    if (!map) return;
    (Object.keys(LAYER_GROUPS) as LayerKey[]).forEach((key) => {
      LAYER_GROUPS[key].forEach((layerId) => {
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(layerId, 'visibility', layers[key] ? 'visible' : 'none');
        }
      });
    });
  }, [map, layers]);
};

const useSettlementClick = (map: MapLibreMap | null, onSelect: (id: string) => void) => {
  useEffect(() => {
    if (!map) return;
    const canvas = map.getCanvas();
    const handleClick = (event: maplibregl.MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id;
      if (typeof id === 'string') onSelect(id);
    };
    const pointer = () => {
      canvas.style.cursor = 'pointer';
    };
    const reset = () => {
      canvas.style.cursor = '';
    };
    map.on('click', LAYER_IDS.settlements, handleClick);
    map.on('mouseenter', LAYER_IDS.settlements, pointer);
    map.on('mouseleave', LAYER_IDS.settlements, reset);
    return () => {
      map.off('click', LAYER_IDS.settlements, handleClick);
      map.off('mouseenter', LAYER_IDS.settlements, pointer);
      map.off('mouseleave', LAYER_IDS.settlements, reset);
    };
  }, [map, onSelect]);
};

const createLabel = (text: string) => {
  const element = document.createElement('span');
  element.className = styles.label ?? '';
  element.setAttribute('aria-hidden', 'true');
  element.textContent = text;
  return element;
};

const landPositions = (lands: LandCollection, landIds: string[]) =>
  lands.features
    .filter((feature) => landIds.includes(feature.properties.id))
    .flatMap((feature) =>
      feature.geometry.type === 'Polygon'
        ? feature.geometry.coordinates.flat()
        : feature.geometry.coordinates.flat(2),
    );

const focusSelection = (map: MapLibreMap, selected: SettlementView, lands: LandCollection) => {
  const positions = landPositions(
    lands,
    selected.candidates.map((candidate) => candidate.landId),
  );
  if (positions.length === 0) {
    map.flyTo({
      center: selected.center,
      zoom: Math.max(map.getZoom(), MAP_VIEW.selectZoom),
      duration: MAP_VIEW.flyDurationMs,
    });
    return;
  }
  const bounds = positions.reduce(
    (box, position) => box.extend([position[0] ?? 0, position[1] ?? 0]),
    new maplibregl.LngLatBounds(selected.center, selected.center),
  );
  map.fitBounds(bounds, {
    padding: MAP_VIEW.fitPaddingPx,
    maxZoom: MAP_VIEW.selectZoom,
    duration: MAP_VIEW.flyDurationMs,
  });
};

const useSelection = (
  map: MapLibreMap | null,
  settlements: SettlementView[],
  selectedId: string | null,
  lands: LandCollection,
) => {
  const selected = settlements.find((view) => view.id === selectedId) ?? null;

  useEffect(() => {
    if (!map || !map.getLayer(LAYER_IDS.selected)) return;
    map.setFilter(LAYER_IDS.selected, ['==', ['get', 'id'], selected?.id ?? '']);
    if (map.getLayer(LAYER_IDS.landCandidates)) {
      map.setFilter(
        LAYER_IDS.landCandidates,
        candidateFilter(selected?.candidates.map((candidate) => candidate.landId) ?? []),
      );
    }
    if (!selected) return;
    const marker = new maplibregl.Marker({ element: createLabel(selected.name), anchor: 'left' })
      .setLngLat(selected.center)
      .addTo(map);
    focusSelection(map, selected, lands);
    return () => {
      marker.remove();
    };
  }, [map, selected, lands]);
};

export const MapCanvas = ({
  settlements,
  visibleIds,
  lands,
  layers,
  selectedId,
  onSelect,
  onLoadError,
}: MapCanvasProps) => {
  const { containerRef, map } = useMapInstance(onLoadError);
  useDataLayers(map, settlements, visibleIds, lands);
  useLayerVisibility(map, layers);
  useSettlementClick(map, onSelect);
  useSelection(map, settlements, selectedId, lands);

  return (
    <>
      <div ref={containerRef} className={styles.map} />
      <div className={styles.zoom}>
        <IconButton
          variant="secondary"
          label={TEXTS.map.zoomIn}
          icon={<Plus aria-hidden />}
          disabled={!map}
          onClick={() => map?.zoomIn()}
        />
        <span aria-hidden className={styles.zoomDivider} />
        <IconButton
          variant="secondary"
          label={TEXTS.map.zoomOut}
          icon={<Minus aria-hidden />}
          disabled={!map}
          onClick={() => map?.zoomOut()}
        />
      </div>
    </>
  );
};
