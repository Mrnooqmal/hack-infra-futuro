import { z } from 'zod';
import demoCasesFile from '../../../config/case-file-demo.json' with { type: 'json' };

const demoCasesSchema = z.object({
  cases: z.array(z.object({ settlement_id: z.string().min(1) }).passthrough()).min(1),
});

export const loadAllowedSettlementIds = (source: unknown = demoCasesFile): ReadonlySet<string> =>
  new Set(demoCasesSchema.parse(source).cases.map((demoCase) => demoCase.settlement_id));

export const loadDemoLandIds = (
  source: unknown = demoCasesFile,
): ReadonlyMap<string, string | null> =>
  new Map(
    z
      .object({
        cases: z.array(
          z.object({ settlement_id: z.string().min(1), land_id: z.string().min(1).nullable() }),
        ),
      })
      .parse(source)
      .cases.map((demoCase) => [demoCase.settlement_id, demoCase.land_id]),
  );
