import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DOCUMENTS_DIR, ORDINANCE_DOCUMENT } from '../constants/documents.ts';
import { dataPath } from '../constants/paths.ts';
import { isCached, queryCroma } from '../integrations/croma/client.ts';
import { redactSignatories, remainingSignatories } from '../services/document-redaction.ts';

const { slug, extractRoute, extractBody } = ORDINANCE_DOCUMENT;

if (!isCached(extractRoute, extractBody)) {
  throw new Error(
    `The ordinance extract is not in data/cache; refusing to query Croma for ${slug}`,
  );
}

const response = await queryCroma(extractRoute, extractBody);
const data = (response.cuerpo?.data ?? {}) as { markdown?: string };
if (!data.markdown) {
  throw new Error(`Cached extract for ${slug} has no markdown`);
}

const clean = redactSignatories(data.markdown);
const leftovers = remainingSignatories(clean);
if (leftovers.length > 0) {
  throw new Error(`Signatory names left after redaction: ${leftovers.length}`);
}

const output = dataPath(...DOCUMENTS_DIR, `${slug}.md`);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, clean.endsWith('\n') ? clean : `${clean}\n`);
console.log(`document ${slug}: ${clean.length} characters written to ${output}`);
