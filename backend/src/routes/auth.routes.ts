import express, { Router } from 'express';
import type { createAuthController } from '../controllers/auth.controller.js';

type AuthController = ReturnType<typeof createAuthController>;

/** Routes that run before the session check. */
export function publicAuthRoutes(auth: AuthController) {
  const router = Router();
  router.use(express.json({ limit: '16kb' }));
  router.get('/google', auth.challenge);
  router.post('/google', auth.signIn);
  router.post('/logout', auth.signOut);
  return router;
}

export function sessionAuthRoutes(auth: AuthController) {
  const router = Router();
  router.get('/me', auth.me);
  return router;
}
