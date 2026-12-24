import { z } from 'zod';

export const createRoomSchema = z.object({
  buildingCode: z.string().trim().min(1).max(32),
  roomCode: z.string().trim().min(2).max(20),
  floor: z.number().int().min(1).max(20).default(1),
  roomType: z.enum(['STANDARD_4', 'AC_4', 'SERVICE_2']).default('STANDARD_4'),
  capacity: z.number().int().min(1).max(12).default(4),
  monthlyPrice: z.number().int().nonnegative().default(800000),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;

// The building stays fixed: moving a room changes its zone, which is a different operation.
export const updateRoomSchema = z.object({
  roomCode: z.string().trim().min(2).max(20),
  floor: z.number().int().min(1).max(20),
  roomType: z.enum(['STANDARD_4', 'AC_4', 'SERVICE_2']),
  capacity: z.number().int().min(1).max(12),
  monthlyPrice: z.number().int().nonnegative(),
  maintenance: z.boolean(),
});

export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
