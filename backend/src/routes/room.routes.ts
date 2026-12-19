import express, { Router } from 'express';
import type { createRoomController } from '../controllers/room.controller.js';
import { requireRole } from '../middlewares/session.js';

export function roomRoutes(rooms: ReturnType<typeof createRoomController>) {
  const router = Router();
  router.use(requireRole('ADMIN'));
  router.get('/', rooms.list);
  router.post('/', express.json({ limit: '16kb' }), rooms.create);
  return router;
}
