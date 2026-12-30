import { z } from 'zod';

export const maintenancePriorities = ['low', 'medium', 'urgent'] as const;
export const maintenanceCancelReasons = ['duplicate', 'working', 'not_dorm', 'other'] as const;

export const createMaintenanceSchema = z.object({
  roomId: z.string().trim().min(1).max(64).optional(),
  category: z.string().trim().min(1).max(40).default('Điện'),
  equipment: z.string().trim().min(2).max(120),
  description: z.string().trim().min(3).max(1000),
  priority: z.enum(maintenancePriorities).default('medium'),
  sharedWithRoom: z.boolean().default(true),
});

export const completeMaintenanceSchema = z.object({
  resolutionNote: z.string().trim().min(3).max(500),
});

export const cancelMaintenanceSchema = z.object({
  reason: z.enum(maintenanceCancelReasons),
  note: z.string().trim().max(500).optional().transform((v) => v || null),
});

export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>;
export type CompleteMaintenanceInput = z.infer<typeof completeMaintenanceSchema>;
export type CancelMaintenanceInput = z.infer<typeof cancelMaintenanceSchema>;
