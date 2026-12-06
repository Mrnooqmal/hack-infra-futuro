import { z } from 'zod/v4';

export const reportMessageSchema = z.object({ report_id: z.string().min(1) });

export type ReportMessage = z.infer<typeof reportMessageSchema>;
