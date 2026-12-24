import { Router } from 'express';
import type { createStayController } from '../controllers/dorm.controller.js';
import type { createRoomController } from '../controllers/room.controller.js';
import { jsonBody } from '../middlewares/jsonBody.js';
import { requireRole } from '../middlewares/session.js';

export function roomRoutes(rooms: ReturnType<typeof createRoomController>, stays: ReturnType<typeof createStayController>) {
  const router = Router();
  router.use(requireRole('ADMIN'));
  router.get('/', rooms.list);
  router.post('/', ...jsonBody, rooms.create);
  router.put('/:id', ...jsonBody, rooms.update);
  router.delete('/:id', rooms.remove);
  router.get('/:id/beds', stays.roomBeds);
  return router;
}
