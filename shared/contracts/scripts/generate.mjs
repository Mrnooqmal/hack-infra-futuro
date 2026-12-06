import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile } from 'json-schema-to-typescript';
import { readSchemas } from './schemas.mjs';

const OUTPUT = join(import.meta.dirname, '..', 'src', 'index.ts');
const BUNDLE_NAME = 'Contracts';
const RENAMED_DEFINITIONS = { Error: 'ApiError' };
const EMPTY_ROOT = new RegExp(`export interface ${BUNDLE_NAME} \\{\\s*\\}`);
const BLOCK_COMMENT = /\/\*\*[\s\S]*?\*\/\s*/g;
const OMITTED_KEYS = new Set(['$schema', '$id', '$defs', 'title', 'description']);

const schemas = readSchemas();

const toPascalCase = (value) =>
  value
    .split(/[^a-zA-Z0-9]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

const definitionName = (file, key) => {
  const name = toPascalCase(key ?? schemas.get(file).title);
  return RENAMED_DEFINITIONS[name] ?? name;
};

const parseRef = (ref, currentFile) => {
  const [file, pointer = ''] = ref.split('#');
  return { file: file || currentFile, segments: pointer.split('/').filter(Boolean) };
};

const lookup = ({ file, segments }) =>
  segments.reduce((node, segment) => node[segment], schemas.get(file));

const namedTarget = ({ file, segments }) => {
  if (segments.length === 0) return definitionName(file);
  const isSharedDefinition = segments.length === 2 && segments[0] === '$defs';
  return isSharedDefinition && file === 'api.schema.json'
    ? definitionName(file, segments[1])
    : null;
};

const mergeObjects = (base, extra) => ({
  ...base,
  ...extra,
  properties: { ...base.properties, ...extra.properties },
  required: [...new Set([...(base.required ?? []), ...(extra.required ?? [])])],
});

const convertEntry = (key, value, file) => {
  if (key === 'properties') {
    return Object.fromEntries(
      Object.entries(value).map(([name, child]) => [name, convert(child, file)]),
    );
  }
  return convert(value, file);
};

const convertPlain = (node, file) => {
  const entries = Object.entries(node)
    .filter(([key]) => !OMITTED_KEYS.has(key) && key !== '$ref')
    .map(([key, value]) => [key, convertEntry(key, value, file)]);
  const result = Object.fromEntries(entries);
  if (result.unevaluatedProperties === false) result.additionalProperties = false;
  delete result.unevaluatedProperties;
  return result;
};

function convert(node, file) {
  if (Array.isArray(node)) return node.map((item) => convert(item, file));
  if (node === null || typeof node !== 'object') return node;
  if (!node.$ref) return convertPlain(node, file);

  const target = parseRef(node.$ref, file);
  const siblings = convertPlain(node, file);
  const name = namedTarget(target);
  if (Object.keys(siblings).length === 0) {
    return name ? { $ref: `#/$defs/${name}` } : convert(lookup(target), target.file);
  }
  return mergeObjects(convert(lookup(target), target.file), siblings);
}

const definitions = {};

for (const [file, schema] of schemas) {
  if (file === 'api.schema.json') {
    for (const [key, definition] of Object.entries(schema.$defs)) {
      definitions[definitionName(file, key)] = convert(definition, file);
    }
  } else {
    definitions[definitionName(file)] = convert(schema, file);
  }
}

const source = await compile({ type: 'object', $defs: definitions }, BUNDLE_NAME, {
  additionalProperties: false,
  bannerComment: '',
  format: false,
  ignoreMinAndMaxItems: true,
  unreachableDefinitions: true,
});

writeFileSync(OUTPUT, source.replace(EMPTY_ROOT, '').replace(BLOCK_COMMENT, ''));
