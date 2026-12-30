import { Router } from 'express';
import type {
  createNotificationController, createRegistrationController, createStayController, createStudentController,
} from '../controllers/dorm.controller.js';
import { jsonBody } from '../middlewares/jsonBody.js';
import { requireRole } from '../middlewares/session.js';

const admin = requireRole('ADMIN');
const student = requireRole('STUDENT');

export function studentRoutes(c: ReturnType<typeof createStudentController>) {
  const router = Router();
  router.get('/me', student, c.getOwn);
  router.put('/me', student, ...jsonBody, c.saveOwn);
  router.get('/roster', admin, c.listRoster);
  router.post('/roster', admin, ...jsonBody, c.importRoster);
  router.get('/verification', admin, c.listForVerification);
  router.patch('/:id/verify', admin, ...jsonBody, c.verifyCard);
  return router;
}

export function registrationRoutes(c: ReturnType<typeof createRegistrationController>) {
  const router = Router();
  router.get('/options', student, c.options);
  router.get('/', requireRole('ADMIN', 'STUDENT'), c.list);
  router.post('/', student, ...jsonBody, c.create);
  router.patch('/:id/approve', admin, ...jsonBody, c.approve);
  router.patch('/:id/reject', admin, ...jsonBody, c.reject);
  return router;
}

export function bedRoutes(c: ReturnType<typeof createStayController>) {
  const router = Router();
  router.use(admin);
  router.get('/available', c.availableBeds);
  router.patch('/:id', ...jsonBody, c.updateBed);
  return router;
}

export function stayRoutes(c: ReturnType<typeof createStayController>) {
  const router = Router();
  router.get('/', requireRole('ADMIN', 'STUDENT'), c.list);
  router.get('/my-room', student, c.myRoom);
  router.post('/check-in', admin, ...jsonBody, c.checkIn);
  router.post('/:id/transfer', admin, ...jsonBody, c.transfer);
  return router;
}

export function notificationRoutes(c: ReturnType<typeof createNotificationController>) {
  const router = Router();
  router.get('/', c.list);
  router.patch('/read-all', ...jsonBody, c.markAllRead);
  router.patch('/:id/read', ...jsonBody, c.markRead);
  return router;
}
