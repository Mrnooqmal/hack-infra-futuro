import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getRepoRoot } from '../src/config/index.ts';

interface ChecklistItem {
  id: string;
  requirement: string;
  cross_check?: string;
  source_id?: string;
  note?: string;
}

interface Checklist {
  step_ids: string[];
  validity: { source_id?: string; note?: string };
  items: ChecklistItem[];
}

const read = <T>(...parts: string[]): T =>
  JSON.parse(readFileSync(resolve(getRepoRoot(), ...parts), 'utf-8')) as T;

const checklists = read<{ checklists: Record<string, Checklist> }>(
  'config',
  'document-checklists.json',
).checklists;
const procedureSteps = new Set(
  Object.keys(read<{ steps: Record<string, unknown> }>('config', 'procedure-templates.json').steps),
);
const sourceIds = new Set(
  read<{ id: string }[]>('data', 'processed', 'sources.json').map((source) => source.id),
);
const landSchema = read<{ properties: Record<string, { properties?: Record<string, unknown> }> }>(
  'docs',
  'CONTRACTS',
  'land.schema.json',
);

const crossCheckExists = (path: string): boolean => {
  const [entity, field, nested] = path.split('.');
  if (entity !== 'land' || !field) {
    return false;
  }
  const property = landSchema.properties[field];
  return Boolean(property) && (!nested || Boolean(property?.properties?.[nested]));
};

const COMPLIANCE_STAGE_CHECKLISTS = [
  'cip',
  'bienes_nacionales',
  'dominio_vigente',
  'factibilidad_sanitaria',
  'permiso_edificacion',
];

describe('document checklists', () => {
  const entries = Object.entries(checklists);

  it('covers the documents of the compliance stage', () => {
    expect(Object.keys(checklists)).toEqual(COMPLIANCE_STAGE_CHECKLISTS);
  });

  it.each(entries)('%s explains every point that cites no source', (_name, checklist) => {
    const points = [checklist.validity, ...checklist.items];
    expect(points.filter((point) => !point.source_id && !point.note)).toEqual([]);
  });

  it.each(entries)('%s cites only sources present in sources.json', (_name, checklist) => {
    const ids = [checklist.validity.source_id, ...checklist.items.map((item) => item.source_id)];
    expect(
      ids.filter((id): id is string => Boolean(id)).filter((id) => !sourceIds.has(id)),
    ).toEqual([]);
  });

  it.each(entries)('%s cross-checks only fields of the land contract', (_name, checklist) => {
    const paths = checklist.items.flatMap((item) => (item.cross_check ? [item.cross_check] : []));
    expect(paths.filter((path) => !crossCheckExists(path))).toEqual([]);
  });

  it.each(entries)('%s has unique item ids', (_name, checklist) => {
    const ids = checklist.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('document checklists and the procedure route', () => {
  it('link every checklist to at least one step', () => {
    for (const [id, checklist] of Object.entries(checklists)) {
      expect(checklist.step_ids.length, id).toBeGreaterThan(0);
    }
  });

  it('only point at steps that exist in the procedure catalog', () => {
    const unknown = Object.entries(checklists).flatMap(([id, checklist]) =>
      checklist.step_ids
        .filter((stepId) => !procedureSteps.has(stepId))
        .map((stepId) => `${id}:${stepId}`),
    );
    expect(unknown).toEqual([]);
  });

  it('do not repeat a step inside the same checklist', () => {
    for (const [id, checklist] of Object.entries(checklists)) {
      expect(new Set(checklist.step_ids).size, id).toBe(checklist.step_ids.length);
    }
  });
});
