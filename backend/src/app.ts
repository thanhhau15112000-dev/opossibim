/// <reference types="@cloudflare/workers-types" />
import { sepayWebhook } from './controllers/sepay.controller.js';
import express from 'express';
import { createAuthController } from './controllers/auth.controller.js';
import {
  createNotificationController, createRegistrationController, createStayController, createStudentController,
} from './controllers/dorm.controller.js';
import { createInvoiceController } from './controllers/invoice.controller.js';
import { createMaintenanceController } from './controllers/maintenance.controller.js';
import { createRoomController } from './controllers/room.controller.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { requireSession, sameOrigin } from './middlewares/session.js';
import { publicAuthRoutes, sessionAuthRoutes } from './routes/auth.routes.js';
import {
  bedRoutes, notificationRoutes, registrationRoutes, stayRoutes, studentRoutes,
} from './routes/dorm.routes.js';
import { bankTransactionRoutes, invoiceRoutes, rateRoutes } from './routes/invoice.routes.js';
import { maintenanceRoutes } from './routes/maintenance.routes.js';
import { roomRoutes } from './routes/room.routes.js';
import { createAuthService } from './services/auth.service.js';
import { createInvoiceService, type Payee } from './services/invoice.service.js';
import { createMaintenanceService } from './services/maintenance.service.js';
import { createNotificationService } from './services/notification.service.js';
import { createRegistrationService } from './services/registration.service.js';
import { createRoomService } from './services/room.service.js';
import { createStayService } from './services/stay.service.js';
import { createStudentService } from './services/student.service.js';

export interface AppConfig {
  sepay?: { secret: string; account: string };
  /** Bank and account students transfer to; shown with the invoice amount and code. */
  payee?: Payee;
  db: D1Database;
  googleClientId: string;
  appOrigin: string;
}

/** Builds the API without Worker-only imports, so tests can run it on Node with a D1 stand-in. */
export function createApp({ db, googleClientId, appOrigin, sepay, payee }: AppConfig) {
  const authService = createAuthService(db, googleClientId);
  const auth = createAuthController(authService, appOrigin);
  const rooms = createRoomController(createRoomService(db));
  const stays = createStayController(createStayService(db));
  const invoices = createInvoiceController(createInvoiceService(db, payee));

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  if (sepay?.secret && sepay.account) {
    app.post('/api/webhooks/sepay', express.raw({ type: 'application/json', limit: '32kb', inflate: false }),
      sepayWebhook(db, sepay.secret, sepay.account));
  }

  app.use('/api', sameOrigin(appOrigin));
  app.use('/api/auth', publicAuthRoutes(auth));
  app.use('/api', requireSession(authService));
  app.use('/api/auth', sessionAuthRoutes(auth));
  app.use('/api/rooms', roomRoutes(rooms, stays));
  app.use('/api/beds', bedRoutes(stays));
  app.use('/api/stays', stayRoutes(stays));
  app.use('/api/students', studentRoutes(createStudentController(createStudentService(db))));
  app.use('/api/registrations', registrationRoutes(createRegistrationController(createRegistrationService(db))));
  app.use('/api/invoices', invoiceRoutes(invoices));
  app.use('/api/utility-rates', rateRoutes(invoices));
  app.use('/api/bank-transactions', bankTransactionRoutes(invoices));
  app.use('/api/maintenance', maintenanceRoutes(createMaintenanceController(createMaintenanceService(db))));
  app.use('/api/notifications', notificationRoutes(createNotificationController(createNotificationService(db))));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
