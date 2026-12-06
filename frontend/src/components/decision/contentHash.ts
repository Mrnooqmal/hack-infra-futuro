import type { DecisionRecord } from '@hif/contracts';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json | undefined };

export const canonicalJson = (value: Json | undefined): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.keys(value)
    .filter((key) => value[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`);
  return `{${entries.join(',')}}`;
};

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');

export const sha256Hex = async (text: string) =>
  toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

export const contentHash = (record: Omit<DecisionRecord, 'id' | 'content_hash'>) =>
  sha256Hex(canonicalJson(record as unknown as Json));

export const recordContent = (record: DecisionRecord) =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => key !== 'id' && key !== 'content_hash'),
  ) as Omit<DecisionRecord, 'id' | 'content_hash'>;

export const verifyContentHash = async (record: DecisionRecord) =>
  (await contentHash(recordContent(record))) === record.content_hash;
