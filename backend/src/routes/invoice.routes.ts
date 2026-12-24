import { Router } from 'express';
import type { createInvoiceController } from '../controllers/invoice.controller.js';
import { jsonBody } from '../middlewares/jsonBody.js';
import { requireRole } from '../middlewares/session.js';

const admin = requireRole('ADMIN');
const student = requireRole('STUDENT');
const anyone = requireRole('ADMIN', 'STUDENT');

export function invoiceRoutes(c: ReturnType<typeof createInvoiceController>) {
  const router = Router();
  router.get('/period', admin, c.period);
  router.post('/period', admin, ...jsonBody, c.closePeriod);
  router.get('/', anyone, c.list);
  router.get('/:id', anyone, c.detail);
  router.post('/:id/events', student, ...jsonBody, c.studentEvent);
  router.post('/:id/cash-payment', admin, ...jsonBody, c.cash);
  return router;
}

export function dashboardRoutes(c: ReturnType<typeof createInvoiceController>) {
  const router = Router();
  router.get('/summary', admin, c.summary);
  return router;
}

export function rateRoutes(c: ReturnType<typeof createInvoiceController>) {
  const router = Router();
  router.get('/', anyone, c.rates);
  router.post('/', admin, ...jsonBody, c.addRate);
  return router;
}

export function bankTransactionRoutes(c: ReturnType<typeof createInvoiceController>) {
  const router = Router();
  router.use(admin);
  router.get('/', c.transactions);
  router.get('/:id/events', c.transactionEvents);
  router.post('/:id/match', ...jsonBody, c.match);
  router.post('/:id/close', ...jsonBody, c.closeReview);
  return router;
}
