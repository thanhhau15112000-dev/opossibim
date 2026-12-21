import type { Request, Response } from 'express';
import { createRoomSchema, updateRoomSchema } from '../models/room.model.js';
import type { RoomService } from '../services/room.service.js';

export function createRoomController(rooms: RoomService) {
  return {
    async list(_req: Request, res: Response) {
      res.json({ success: true, data: await rooms.list() });
    },

    async create(req: Request, res: Response) {
      const result = createRoomSchema.safeParse(req.body);
      if (!result.success) return res.sendStatus(400);
      res.status(201).json({ success: true, data: await rooms.create(result.data) });
    },

    async update(req: Request, res: Response) {
      const result = updateRoomSchema.safeParse(req.body);
      if (!result.success) return res.sendStatus(400);
      res.json({ success: true, data: await rooms.update(String(req.params.id), result.data) });
    },

    async remove(req: Request, res: Response) {
      await rooms.remove(String(req.params.id));
      res.sendStatus(204);
    },
  };
}
