import type {
  CircleLayerSpecification,
  ExpressionSpecification,
  FillLayerSpecification,
  LineLayerSpecification,
} from 'maplibre-gl';
import type { Feature, FeatureCollection, Point } from 'geojson';
import {
  CANDIDATE_OUTLINE_PX,
  LAND_DISCARDED_DASH,
  LAND_FILL_OPACITY,
  LAND_OUTLINE_PX,
  MARKER_RADIUS_PX,
  MARKER_STROKE_PX,
  SELECTION_RING_PX,
} from '../../constants/map';
import type { StatusTone } from '../ui';
import type { SettlementView } from './settlementModel';

export const SOURCE_IDS = { settlements: 'settlements', lands: 'lands' } as const;

export const LAYER_IDS = {
  landFill: 'lands-fill',
  landEligible: 'lands-eligible',
  landDiscarded: 'lands-discarded',
  landCandidates: 'lands-candidates',
  settlements: 'settlements-circle',
  selected: 'settlements-selected',
} as const;

export const LAYER_GROUPS = {
  settlements: [LAYER_IDS.settlements, LAYER_IDS.selected],
  lands: [
    LAYER_IDS.landFill,
    LAYER_IDS.landEligible,
    LAYER_IDS.landDiscarded,
    LAYER_IDS.landCandidates,
  ],
} as const;

export type LayerKey = keyof typeof LAYER_GROUPS;

type SettlementPointProps = {
  id: string;
  households: number;
  tone: StatusTone;
  dimmed: boolean;
};

const readToken = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const toneColor = (property: 'stroke' | 'fill'): ExpressionSpecification => {
  const suffix = property === 'fill' ? '-bg' : '';
  return [
    'match',
    ['get', 'tone'],
    'info',
    readToken(`--color-rec-stay${suffix}`),
    'warning',
    readToken(`--color-rec-relocate${suffix}`),
    readToken(`--color-rec-unknown${suffix}`),
  ];
};

export const toSettlementPoints = (
  views: SettlementView[],
  visibleIds: Set<string>,
): FeatureCollection<Point, SettlementPointProps> => ({
  type: 'FeatureCollection',
  features: views.map((view): Feature<Point, SettlementPointProps> => ({
    type: 'Feature',
    id: view.id,
    geometry: { type: 'Point', coordinates: view.center },
    properties: {
      id: view.id,
      households: view.households,
      tone: view.tone,
      dimmed: !visibleIds.has(view.id),
    },
  })),
});

const radiusExpression = (maxHouseholds: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['sqrt', ['get', 'households']],
  0,
  MARKER_RADIUS_PX.min,
  Math.sqrt(Math.max(maxHouseholds, 1)),
  MARKER_RADIUS_PX.max,
];

export const settlementLayers = (
  maxHouseholds: number,
): [CircleLayerSpecification, CircleLayerSpecification] => {
  const radius = radiusExpression(maxHouseholds);
  const dimmedOpacity = Number(readToken('--opacity-dimmed'));
  return [
    {
      id: LAYER_IDS.settlements,
      type: 'circle',
      source: SOURCE_IDS.settlements,
      paint: {
        'circle-radius': radius,
        'circle-color': toneColor('fill'),
        'circle-stroke-color': toneColor('stroke'),
        'circle-stroke-width': MARKER_STROKE_PX,
        'circle-opacity': ['case', ['get', 'dimmed'], dimmedOpacity, 1],
        'circle-stroke-opacity': ['case', ['get', 'dimmed'], dimmedOpacity, 1],
      },
    },
    {
      id: LAYER_IDS.selected,
      type: 'circle',
      source: SOURCE_IDS.settlements,
      filter: ['==', ['get', 'id'], ''],
      paint: {
        'circle-radius': ['+', radius, SELECTION_RING_PX],
        'circle-color': 'transparent',
        'circle-stroke-color': readToken('--color-covered'),
        'circle-stroke-width': MARKER_STROKE_PX,
      },
    },
  ];
};

export const candidateFilter = (landIds: string[]): ExpressionSpecification => [
  'in',
  ['get', 'id'],
  ['literal', landIds],
];

export const landLayers = (): [
  FillLayerSpecification,
  LineLayerSpecification,
  LineLayerSpecification,
  LineLayerSpecification,
] => [
  {
    id: LAYER_IDS.landFill,
    type: 'fill',
    source: SOURCE_IDS.lands,
    paint: {
      'fill-color': [
        'case',
        ['get', 'eligible'],
        readToken('--color-land-eligible'),
        readToken('--color-land-discarded'),
      ],
      'fill-opacity': LAND_FILL_OPACITY,
    },
  },
  {
    id: LAYER_IDS.landEligible,
    type: 'line',
    source: SOURCE_IDS.lands,
    filter: ['==', ['get', 'eligible'], true],
    paint: { 'line-color': readToken('--color-land-eligible'), 'line-width': LAND_OUTLINE_PX },
  },
  {
    id: LAYER_IDS.landDiscarded,
    type: 'line',
    source: SOURCE_IDS.lands,
    filter: ['==', ['get', 'eligible'], false],
    paint: {
      'line-color': readToken('--color-land-discarded'),
      'line-width': LAND_OUTLINE_PX,
      'line-dasharray': [...LAND_DISCARDED_DASH],
    },
  },
  {
    id: LAYER_IDS.landCandidates,
    type: 'line',
    source: SOURCE_IDS.lands,
    filter: candidateFilter([]),
    paint: { 'line-color': readToken('--color-covered'), 'line-width': CANDIDATE_OUTLINE_PX },
  },
];
