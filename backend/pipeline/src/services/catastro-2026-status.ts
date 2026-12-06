import { CATASTRO_2026_FISCAL, CATASTRO_2026_RADICATION } from '../constants/catastro.ts';
import type { Catastro2026Record } from '../sources/catastro-2026.ts';
import type { SettlementProperties } from '../types/settlement.ts';

export const isFiscalIn2026 = (record: Catastro2026Record | undefined): boolean =>
  (record?.PROPIEDADD ?? '').trim().toUpperCase() === CATASTRO_2026_FISCAL;

export const policyStatusFrom2026 = (
  record: Catastro2026Record | undefined,
): SettlementProperties['policy_status'] =>
  record && CATASTRO_2026_RADICATION.test((record.ESTRATEGIA ?? '').trim())
    ? 'radicacion_in_progress'
    : 'unknown';
