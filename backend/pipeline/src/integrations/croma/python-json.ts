type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

const ESCAPES: Record<string, string> = {
  '"': '\\"',
  '\\': '\\\\',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
  '\b': '\\b',
  '\f': '\\f',
};

const ASCII_LIMIT = 0x7f;
const CONTROL_LIMIT = 0x20;

const escapeUnit = (unit: string): string => {
  const escaped = ESCAPES[unit];
  if (escaped) {
    return escaped;
  }
  const code = unit.charCodeAt(0);
  if (code < CONTROL_LIMIT || code > ASCII_LIMIT) {
    return `\\u${code.toString(16).padStart(4, '0')}`;
  }
  return unit;
};

const dumpString = (value: string): string =>
  `"${Array.from({ length: value.length }, (_, i) => escapeUnit(value.charAt(i))).join('')}"`;

const dumpNumber = (value: number): string => {
  if (!Number.isFinite(value)) {
    throw new Error(`Cannot serialize non-finite number: ${value}`);
  }
  return String(value);
};

const dumpObject = (value: { [key: string]: JsonValue }): string => {
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${dumpString(key)}: ${pythonJsonDumps(value[key] as JsonValue)}`).join(', ')}}`;
};

export const pythonJsonDumps = (value: JsonValue): string => {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    return dumpNumber(value);
  }
  if (typeof value === 'string') {
    return dumpString(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(pythonJsonDumps).join(', ')}]`;
  }
  return dumpObject(value);
};

export type { JsonValue };
