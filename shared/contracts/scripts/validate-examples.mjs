import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { CONTRACTS_DIR, readJson, readSchemas, SCHEMA_SUFFIX } from './schemas.mjs';

const EXAMPLES_DIR = join(CONTRACTS_DIR, 'examples');
const EXAMPLE_SUFFIX = '.example.json';
const SPECIAL_TARGETS = {
  'api-error': 'api.schema.json#/$defs/error',
  'api-report-job': 'api.schema.json#/$defs/report_job',
  'report-insufficient': 'report.schema.json',
  'api-document-upload-ticket': 'api.schema.json#/$defs/document_upload_ticket',
  'api-case-document-list': 'api.schema.json#/$defs/case_document_list',
  'api-step-confirmation': 'api.schema.json#/$defs/step_confirmation',
};

const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);

for (const schema of readSchemas().values()) ajv.addSchema(schema);

const failures = readdirSync(EXAMPLES_DIR)
  .filter((file) => file.endsWith(EXAMPLE_SUFFIX))
  .flatMap((file) => {
    const name = file.slice(0, -EXAMPLE_SUFFIX.length);
    const target = SPECIAL_TARGETS[name] ?? `${name}${SCHEMA_SUFFIX}`;
    const valid = ajv.validate(target, readJson(join(EXAMPLES_DIR, file)));
    return valid ? [] : [`${file}: ${ajv.errorsText()}`];
  });

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
