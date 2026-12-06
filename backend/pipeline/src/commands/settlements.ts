import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { dataPath } from '../constants/paths.ts';
import {
  MISSING_DATA_SOURCE_ID,
  MISSING_DATA_TITLE,
  SETTLEMENTS_OUTPUT,
  TSUNAMI_SOURCE_ID,
} from '../constants/sources.ts';
import { COMMUNE_CODES } from '../constants/territory.ts';
import {
  LANDSLIDE_SOURCE,
  LANDSLIDE_SOURCE_ID,
  WILDFIRE_SOURCE,
  WILDFIRE_SOURCE_ID,
} from '../constants/risks.ts';
import { assertContract } from '../schemas/contracts.ts';
import {
  buildSettlement,
  catastroSourceId,
  type SettlementLayers,
} from '../services/settlement-builder.ts';
import {
  catastroExcerpt,
  fiscalLandExcerpt,
  missingDataExcerpt,
  prcExcerpt,
} from '../services/excerpts.ts';
import { rawSourceRecord, upsertSources } from '../services/source-registry.ts';
import {
  FISCAL_LANDS_SOURCE,
  loadFiscalLandInfo,
  loadFiscalParcels,
} from '../sources/fiscal-lands.ts';
import { loadPrcZones, PRC_VINA_SOURCE, type PrcZone } from '../sources/prc.ts';
import { catastroAreaM2, loadSettlementFeatures } from '../sources/settlements.ts';
import { TSUNAMI_SOURCE } from '../sources/tsunami.ts';
import { loadHazardLayers } from '../services/territory-layers.ts';
import type { SettlementProperties, SourceRecord } from '../types/settlement.ts';

const SETTLEMENTS_SOURCE = 'settlements_shapefile_zip';
const ROL_IN_LAND_ID = /^\d{5}-(.+)$/;

const layers: SettlementLayers = {
  fiscalParcels: loadFiscalParcels(),
  prcZones: loadPrcZones(),
  hazards: loadHazardLayers(),
};

const features = (await loadSettlementFeatures()).filter((f) => f.record.COMUNA in COMMUNE_CODES);
const built = features.map((f) => ({ geometry: f.geometry, ...buildSettlement(f, layers) }));
const properties = built.map((b) => b.properties);

assertContract('settlement.schema.json', properties, 'settlements');

const recordById = new Map(
  features.map((f) => [`cnc2022-${Number(f.record.FOLIO_NUM)}`, f.record]),
);

const catastroExcerptFor = (s: SettlementProperties): string => {
  const record = recordById.get(s.id);
  return catastroExcerpt(
    s.name,
    s.commune,
    s.households,
    record ? catastroAreaM2(record) : null,
    record?.AN_CAT ?? null,
  );
};

const catastroSources = (items: SettlementProperties[]): SourceRecord[] =>
  items.map((s) =>
    rawSourceRecord(SETTLEMENTS_SOURCE, {
      id: catastroSourceId(s.id),
      type: 'minvu_catastro',
      reference: s.id.replace('cnc2022-', ''),
      excerpt: catastroExcerptFor(s),
    }),
  );

const fiscalInfo = loadFiscalLandInfo();

const fiscalExcerptFor = (landId: string): string | null => {
  const info = fiscalInfo.get(landId);
  return info ? fiscalLandExcerpt(info.rol, info.communeBn, info.condition, info.records) : null;
};

const fiscalSources = (items: SettlementProperties[]): SourceRecord[] =>
  [...new Set(items.flatMap((s) => s.fiscal_land_ids ?? []))].map((landId) =>
    rawSourceRecord(FISCAL_LANDS_SOURCE, {
      id: `bienes_nacionales:${landId}`,
      type: 'bienes_nacionales',
      reference: ROL_IN_LAND_ID.exec(landId)?.[1] ?? landId,
      excerpt: fiscalExcerptFor(landId),
    }),
  );

const prcSources = (items: { properties: SettlementProperties; zone: PrcZone | null }[]) =>
  items
    .filter((b) => b.zone && b.properties.prc_zone)
    .map((b) =>
      rawSourceRecord(PRC_VINA_SOURCE, {
        id: b.properties.prc_zone?.source_id as string,
        type: 'prc',
        reference: b.zone?.code ?? null,
        excerpt: b.zone ? prcExcerpt(b.zone) : null,
      }),
    );

const sources: SourceRecord[] = [
  ...catastroSources(properties),
  ...fiscalSources(properties),
  ...prcSources(built),
  rawSourceRecord(TSUNAMI_SOURCE, { id: TSUNAMI_SOURCE_ID, type: 'senapred' }),
  rawSourceRecord(WILDFIRE_SOURCE, { id: WILDFIRE_SOURCE_ID, type: 'web' }),
  rawSourceRecord(LANDSLIDE_SOURCE, { id: LANDSLIDE_SOURCE_ID, type: 'web' }),
  {
    ...rawSourceRecord(SETTLEMENTS_SOURCE, { id: MISSING_DATA_SOURCE_ID, type: 'manual' }),
    title: MISSING_DATA_TITLE,
    excerpt: missingDataExcerpt(),
    url: null,
    data_date: null,
  },
];

assertContract('source.schema.json', sources, 'sources');

const collection: FeatureCollection<Geometry, SettlementProperties> = {
  type: 'FeatureCollection',
  features: built.map((b): Feature<Geometry, SettlementProperties> => ({
    type: 'Feature',
    geometry: b.geometry,
    properties: b.properties,
  })),
};

const output = dataPath(...SETTLEMENTS_OUTPUT);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(collection)}\n`);
const totalSources = upsertSources(sources);
console.log(`settlements: ${properties.length} written to ${output}`);
console.log(`sources: ${sources.length} upserted, ${totalSources} in sources.json`);
