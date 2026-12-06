import { readFileSync, writeFileSync } from 'node:fs';
import type { Land, Settlement } from '@hif/contracts';
import type { FeatureCollection, Geometry } from 'geojson';
import { dataPath } from '../constants/paths.ts';
import { COMMUNE_SUMMARY_OUTPUT, EVALUATIONS_OUTPUT } from '../constants/engine.ts';
import { LANDS_OUTPUT, SETTLEMENTS_OUTPUT, SOURCES_OUTPUT } from '../constants/sources.ts';
import { assertContract } from '../schemas/contracts.ts';
import { placeFeature } from '../services/evaluation-engine.ts';
import { runEngine } from '../services/run-engine.ts';
import { assertKnownSources } from '../services/source-check.ts';
import { loadRules } from '../sources/rules.ts';
import type { SourceRecord } from '../types/settlement.ts';

const readCollection = <Properties>(
  output: readonly string[],
): FeatureCollection<Geometry, Properties> =>
  JSON.parse(readFileSync(dataPath(...output), 'utf-8')) as FeatureCollection<Geometry, Properties>;

const place = <Properties>(collection: FeatureCollection<Geometry, Properties>) =>
  collection.features.map((feature) =>
    placeFeature(feature.geometry, feature.properties as Properties),
  );

const writeJson = (output: readonly string[], value: unknown): string => {
  const file = dataPath(...output);
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  return file;
};

const sources = JSON.parse(readFileSync(dataPath(...SOURCES_OUTPUT), 'utf-8')) as SourceRecord[];

const { evaluations, summaries } = runEngine({
  settlements: place(readCollection<Settlement>(SETTLEMENTS_OUTPUT)),
  lands: place(readCollection<Land>(LANDS_OUTPUT)),
  rules: loadRules(),
  generatedAt: new Date().toISOString(),
});

assertContract('evaluation.schema.json', evaluations, 'evaluations');
assertContract('commune-summary.schema.json', summaries, 'summaries');
assertKnownSources(evaluations, summaries, sources);

console.log(
  `evaluations: ${evaluations.length} written to ${writeJson(EVALUATIONS_OUTPUT, evaluations)}`,
);
console.log(
  `summaries: ${summaries.length} written to ${writeJson(COMMUNE_SUMMARY_OUTPUT, summaries)}`,
);
