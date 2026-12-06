import { HTTP_TOO_MANY_REQUESTS, SII_PROPERTY_ENDPOINT } from '../constants/croma.ts';
import { LAND_COMMUNES } from '../constants/territory.ts';
import { isCached, queryCroma } from '../integrations/croma/client.ts';
import type { CromaResponse } from '../integrations/croma/cache.ts';
import type { PrioritizedLand } from './land-priority.ts';

export interface SiiResult {
  status: number;
  encontrado: boolean | null;
  destino: string | null;
  direccion: string | null;
  avaluo: number | null;
  lat: number | null;
  lon: number | null;
  consultado: string | null;
  error: unknown;
}

export interface LandWithSii extends PrioritizedLand {
  sii: SiiResult | null;
}

export interface LookupSummary {
  lands: LandWithSii[];
  newQueries: number;
}

type Loose = Record<string, unknown>;

const siiBody = (land: PrioritizedLand) => ({
  comuna: LAND_COMMUNES[land.comuna_bn]?.siiCommune ?? land.comuna_bn,
  block: land.manzana,
  lot: land.predio,
});

const toSiiResult = (response: CromaResponse): SiiResult => {
  const body = (response.cuerpo ?? {}) as Loose;
  const data = (body.data ?? {}) as Loose;
  const property = (data.property ?? {}) as Loose;
  return {
    status: response.status,
    encontrado: (data.found as boolean | undefined) ?? null,
    destino: (property.land_use as string | undefined) ?? null,
    direccion: (property.address as string | undefined) ?? null,
    avaluo: (property.appraisal_total as number | undefined) ?? null,
    lat: (property.latitude as number | undefined) ?? null,
    lon: (property.longitude as number | undefined) ?? null,
    consultado: (data.checked_at as string | undefined) ?? null,
    error: body.error ?? null,
  };
};

const logLine = (land: PrioritizedLand, sii: SiiResult, response: CromaResponse): void => {
  console.log(
    `${land.rol.padStart(12)} ${String(sii.destino).padEnd(28)} ${land.campamento_mas_cercano.slice(0, 25).padEnd(25)} ${String(land.distancia_m).padStart(5)} m  restantes=${response.restantes ?? null}`,
  );
};

export const lookupSii = async (
  lands: PrioritizedLand[],
  maxNewQueries: number,
): Promise<LookupSummary> => {
  const out: LandWithSii[] = [];
  let newQueries = 0;
  for (const land of lands) {
    const body = siiBody(land);
    const cached = isCached(SII_PROPERTY_ENDPOINT, body);
    if (!cached && newQueries >= maxNewQueries) {
      out.push({ ...land, sii: null });
      continue;
    }
    const response = await queryCroma(SII_PROPERTY_ENDPOINT, body);
    newQueries += cached ? 0 : 1;
    const sii = toSiiResult(response);
    out.push({ ...land, sii });
    logLine(land, sii, response);
    if (response.status === HTTP_TOO_MANY_REQUESTS) {
      console.log('Rate limit reached; stopping.');
      break;
    }
  }
  return { lands: out, newQueries };
};
