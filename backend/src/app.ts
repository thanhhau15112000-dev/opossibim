/// <reference types="@cloudflare/workers-types" />
import { sepayWebhook } from './controllers/sepay.controller.js';
import express from 'express';
import { createAuthController } from './controllers/auth.controller.js';
import { createRoomController } from './controllers/room.controller.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { requireSession, sameOrigin } from './middlewares/session.js';
import { publicAuthRoutes, sessionAuthRoutes } from './routes/auth.routes.js';
import { roomRoutes } from './routes/room.routes.js';
import { createAuthService } from './services/auth.service.js';
import { createRoomService } from './services/room.service.js';

export interface AppConfig {
  sepay?: { secret: string; account: string };
  db: D1Database;
  googleClientId: string;
  appOrigin: string;
}

/** Builds the API without Worker-only imports, so tests can run it on Node with a D1 stand-in. */
export function createApp({ db, googleClientId, appOrigin, sepay }: AppConfig) {
  const authService = createAuthService(db, googleClientId);
  const auth = createAuthController(authService, appOrigin);
  const rooms = createRoomController(createRoomService(db));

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
  app.use('/api/rooms', roomRoutes(rooms));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
