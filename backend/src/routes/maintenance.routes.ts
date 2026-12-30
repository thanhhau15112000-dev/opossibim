import { Router } from 'express';
import type { createMaintenanceController } from '../controllers/maintenance.controller.js';
import { jsonBody } from '../middlewares/jsonBody.js';
import { requireRole } from '../middlewares/session.js';

const admin = requireRole('ADMIN');

export function maintenanceRoutes(c: ReturnType<typeof createMaintenanceController>) {
  const router = Router();
  router.get('/', requireRole('ADMIN', 'STUDENT'), c.list);
  router.post('/', requireRole('ADMIN', 'STUDENT'), ...jsonBody, c.create);
  router.patch('/:id/start', admin, c.start);
  router.patch('/:id/complete', admin, ...jsonBody, c.complete);
  router.patch('/:id/cancel', admin, ...jsonBody, c.cancel);
  return router;
}
