import type { Land, Settlement } from '@hif/contracts';
import {
  BIENES_NACIONALES_SOURCE_PREFIX,
  CATASTRO_SOURCE_PREFIX,
} from '../../constants/case-file-agent';
import { DRAFT_FACT_VALUES } from '../../constants/case-file-agent-messages';

export interface DraftFact {
  value: string;
  source_id: string;
}

export type DraftFacts = Record<string, DraftFact>;

const fact = (value: string | number, sourceId: string | undefined | null) =>
  sourceId ? { value: String(value), source_id: sourceId } : null;

const settlementFacts = (settlement: Settlement) => {
  const catastroId = settlement.source_ids.find((id) => id.startsWith(CATASTRO_SOURCE_PREFIX));
  return {
    settlement_commune: fact(settlement.commune, catastroId),
    settlement_households: fact(settlement.households, catastroId),
    settlement_zone: settlement.prc_zone
      ? fact(settlement.prc_zone.code, settlement.prc_zone.source_id)
      : null,
  };
};

const landFacts = (land: Land) => {
  const fiscalId = `${BIENES_NACIONALES_SOURCE_PREFIX}${land.id}`;
  const registeredFiscal = land.source_ids.includes(fiscalId) ? fiscalId : null;
  return {
    land_rol: fact(land.rol, land.vacant.source_id),
    land_commune: fact(land.commune, registeredFiscal ?? land.vacant.source_id),
    land_fiscal: fact(DRAFT_FACT_VALUES.landFiscal, registeredFiscal),
    land_zone: land.prc_zone ? fact(land.prc_zone.code, land.prc_zone.source_id) : null,
  };
};

export const buildDraftFacts = (settlement: Settlement, land: Land | null): DraftFacts =>
  Object.fromEntries(
    Object.entries({ ...settlementFacts(settlement), ...(land ? landFacts(land) : {}) }).filter(
      (entry): entry is [string, DraftFact] => entry[1] !== null,
    ),
  );
