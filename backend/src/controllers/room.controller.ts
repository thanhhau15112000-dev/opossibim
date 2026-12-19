import type { Request, Response } from 'express';
import { createRoomSchema } from '../models/room.model.js';
import type { RoomService } from '../services/room.service.js';

export function createRoomController(rooms: RoomService) {
  return {
    async list(_req: Request, res: Response) {
      res.json({ success: true, data: await rooms.list() });
    },

    async create(req: Request, res: Response) {
      if (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(403);
      const result = createRoomSchema.safeParse(req.body);
      if (!result.success) return res.sendStatus(400);
      res.status(201).json({ success: true, data: await rooms.create(result.data) });
    },
  };
}
