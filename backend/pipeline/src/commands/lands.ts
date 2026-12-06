import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { dataPath } from '../constants/paths.ts';
import {
  LANDS_OUTPUT,
  MISSING_DATA_SOURCE_ID,
  MISSING_DATA_TITLE,
  SII_SOURCE_TITLE_PREFIX,
  TSUNAMI_SOURCE_ID,
} from '../constants/sources.ts';
import {
  LANDSLIDE_SOURCE,
  LANDSLIDE_SOURCE_ID,
  WILDFIRE_SOURCE,
  WILDFIRE_SOURCE_ID,
} from '../constants/risks.ts';
import { assertContract } from '../schemas/contracts.ts';
import {
  buildLand,
  groupByLandId,
  type BuiltLand,
  type LandLayers,
} from '../services/land-builder.ts';
import {
  fiscalLandExcerpt,
  missingDataExcerpt,
  prcExcerpt,
  siiExcerpt,
} from '../services/excerpts.ts';
import { rawSourceRecord, upsertSources } from '../services/source-registry.ts';
import {
  FISCAL_LANDS_SOURCE,
  loadFiscalLandFeatures,
  loadFiscalLandInfo,
} from '../sources/fiscal-lands.ts';
import { loadPrcZones, PRC_VINA_SOURCE } from '../sources/prc.ts';
import { loadDensityConfig } from '../sources/prc-density.ts';
import { loadSiiResults } from '../sources/sii-results.ts';
import { TSUNAMI_SOURCE } from '../sources/tsunami.ts';
import { loadHazardLayers } from '../services/territory-layers.ts';
import type { LandProperties, SourceRecord } from '../types/settlement.ts';

const layers: LandLayers = {
  prcZones: loadPrcZones(),
  hazards: loadHazardLayers(),
  siiResults: loadSiiResults(),
  densities: loadDensityConfig(),
};

const built = groupByLandId(loadFiscalLandFeatures()).map((group) => buildLand(group, layers));
const properties = built.map((b) => b.properties);

assertContract('land.schema.json', properties, 'lands');

const fiscalInfo = loadFiscalLandInfo();

const fiscalSource = (land: LandProperties): SourceRecord => {
  const info = fiscalInfo.get(land.id);
  return rawSourceRecord(FISCAL_LANDS_SOURCE, {
    id: `bienes_nacionales:${land.id}`,
    type: 'bienes_nacionales',
    reference: land.rol,
    excerpt: info
      ? fiscalLandExcerpt(info.rol, info.communeBn, info.condition, info.records)
      : null,
  });
};

const siiSource = (b: BuiltLand): SourceRecord[] =>
  b.sii?.encontrado
    ? [
        {
          id: `sii_mapas:${b.properties.id}`,
          type: 'sii_mapas',
          title: `${SII_SOURCE_TITLE_PREFIX} ${b.properties.rol}`,
          url: null,
          reference: b.properties.rol,
          excerpt: siiExcerpt(b.properties.rol, b.sii),
          data_date: null,
          retrieved_at: b.sii.consultado ?? new Date().toISOString(),
        },
      ]
    : [];

const prcSource = (b: BuiltLand): SourceRecord[] =>
  b.zone && b.properties.prc_zone?.source_id
    ? [
        rawSourceRecord(PRC_VINA_SOURCE, {
          id: b.properties.prc_zone.source_id,
          type: 'prc',
          reference: b.zone.code,
          excerpt: prcExcerpt(b.zone),
        }),
      ]
    : [];

const sources: SourceRecord[] = [
  ...layers.densities.sources,
  ...built.flatMap((b) => [fiscalSource(b.properties), ...siiSource(b), ...prcSource(b)]),
  rawSourceRecord(TSUNAMI_SOURCE, { id: TSUNAMI_SOURCE_ID, type: 'senapred' }),
  rawSourceRecord(WILDFIRE_SOURCE, { id: WILDFIRE_SOURCE_ID, type: 'web' }),
  rawSourceRecord(LANDSLIDE_SOURCE, { id: LANDSLIDE_SOURCE_ID, type: 'web' }),
  {
    ...rawSourceRecord(FISCAL_LANDS_SOURCE, { id: MISSING_DATA_SOURCE_ID, type: 'manual' }),
    title: MISSING_DATA_TITLE,
    excerpt: missingDataExcerpt(),
    url: null,
    data_date: null,
  },
];

assertContract('source.schema.json', sources, 'sources');

const collection: FeatureCollection<Geometry, LandProperties> = {
  type: 'FeatureCollection',
  features: built.map((b): Feature<Geometry, LandProperties> => ({
    type: 'Feature',
    geometry: b.geometry,
    properties: b.properties,
  })),
};

const output = dataPath(...LANDS_OUTPUT);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(collection)}\n`);
const totalSources = upsertSources(sources);
console.log(`lands: ${properties.length} written to ${output}`);
console.log(`sources: ${sources.length} upserted, ${totalSources} in sources.json`);
