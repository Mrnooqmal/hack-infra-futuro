import { EXCERPT_TEMPLATES, UNKNOWN_TEXT } from '../constants/excerpts.ts';
import type { Catastro2026Record } from '../sources/catastro-2026.ts';
import type { PrcZone } from '../sources/prc.ts';
import type { SiiResult } from './sii-lookup.ts';

const fill = (template: string, values: Record<string, string | number | null | undefined>) =>
  template.replace(/\{(\w+)\}/g, (_m, key: string) => String(values[key] ?? UNKNOWN_TEXT));

const clp = (value: number | null): string | null =>
  value === null ? null : value.toLocaleString('es-CL');

export const catastroExcerpt = (
  name: string,
  commune: string,
  households: number,
  areaM2: number | null,
  entry: string | null,
): string =>
  fill(EXCERPT_TEMPLATES.catastro, {
    name,
    commune,
    households,
    area: areaM2 === null ? null : Math.round(areaM2).toLocaleString('es-CL'),
    entry,
  });

export const fiscalLandExcerpt = (
  rol: string,
  commune: string,
  condition: string,
  records: number,
): string =>
  fill(EXCERPT_TEMPLATES.fiscalLand, {
    rol,
    commune,
    condition,
    duplicates: records > 1 ? fill(EXCERPT_TEMPLATES.fiscalDuplicates, { count: records }) : '',
  });

export const siiExcerpt = (rol: string, sii: SiiResult): string =>
  fill(EXCERPT_TEMPLATES.sii, {
    rol,
    destination: sii.destino,
    address: sii.direccion,
    appraisal: clp(sii.avaluo),
  });

export const prcExcerpt = (zone: PrcZone): string =>
  fill(EXCERPT_TEMPLATES.prc, {
    zone: zone.code,
    sector: zone.sector || null,
    permitted: zone.permittedUses.trim() || null,
    prohibited: zone.prohibitedUses.trim() || null,
  });

export const missingDataExcerpt = (): string => EXCERPT_TEMPLATES.missingData;

export const catastro2026Excerpt = (record: Catastro2026Record): string =>
  fill(EXCERPT_TEMPLATES.catastro2026, {
    name: record.NOM,
    commune: record.COM,
    status: record.EST,
    strategy: record.ESTRATEGIA,
    ownership: record.PROPIEDADD,
    households: record.HOGARESCAT,
  });

export const missingIn2026Note = (): string => EXCERPT_TEMPLATES.missingIn2026;
