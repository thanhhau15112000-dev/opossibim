import { z } from 'zod';

export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const meter = z.number().min(0).max(10_000_000);
const note = z.string().trim().min(3).max(300);

export const closePeriodSchema = z.object({
  month,
  readings: z.array(z.object({
    roomId: z.string().min(1).max(64),
    /** Only for a room's first reading; later ones carry over from the previous month. */
    electricOld: meter.optional(),
    waterOld: meter.optional(),
    electricNew: meter,
    waterNew: meter,
  })).min(1).max(1000),
});

export const rateSchema = z.object({
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-01$/),
  electricPrice: z.number().int().min(0).max(100_000),
  waterPrice: z.number().int().min(0).max(1_000_000),
});

export const studentEventSchema = z.object({ type: z.enum(['QR_OPENED', 'QR_CLOSED', 'TRANSFER_CLAIMED']) });
export const matchSchema = z.object({ invoiceCode: z.string().trim().toUpperCase().min(4).max(32), note });
export const closeReviewSchema = z.object({ note });

export type ClosePeriodInput = z.infer<typeof closePeriodSchema>;
export type RateInput = z.infer<typeof rateSchema>;
export type StudentEventType = z.infer<typeof studentEventSchema>['type'];
