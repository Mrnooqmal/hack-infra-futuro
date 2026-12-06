import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { dataPath, SII_LANDS_OUTPUT } from '../constants/paths.ts';
import { DEFAULT_MAX_NEW_SII_QUERIES } from '../constants/territory.ts';
import { prioritizeLands } from '../services/land-priority.ts';
import { lookupSii } from '../services/sii-lookup.ts';
import { loadFiscalLands } from '../sources/fiscal-lands.ts';
import { loadSettlements } from '../sources/settlements.ts';

const { values } = parseArgs({
  options: {
    max: { type: 'string', default: String(DEFAULT_MAX_NEW_SII_QUERIES) },
    'list-only': { type: 'boolean', default: false },
    output: { type: 'string', default: dataPath(...SII_LANDS_OUTPUT) },
  },
});

const lands = prioritizeLands(loadFiscalLands(), await loadSettlements());

if (values['list-only']) {
  lands.forEach((l) =>
    console.log(l.comuna_bn, l.rol, l.campamento_mas_cercano, l.distancia_m, l.dist_prioritario_m),
  );
} else {
  const { lands: result, newQueries } = await lookupSii(lands, Number(values.max));
  mkdirSync(dirname(values.output), { recursive: true });
  writeFileSync(values.output, JSON.stringify(result, null, 1));
  console.log(`New queries: ${newQueries}. Saved to ${values.output}`);
}
