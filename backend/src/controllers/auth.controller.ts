import type { Request, Response } from 'express';
import { cookieOptions, nonceCookie, readCookie, sessionCookie } from '../middlewares/session.js';
import { randomToken, sessionMaxAgeMs, type AuthService } from '../services/auth.service.js';

export function createAuthController(auth: AuthService, origin: string) {
  return {
    challenge(_req: Request, res: Response) {
      if (!auth.clientId || !origin) return res.sendStatus(503);
      const nonce = randomToken();
      res.cookie(nonceCookie, nonce, { ...cookieOptions, maxAge: 600000 });
      res.json({ clientId: auth.clientId, nonce });
    },

    async signIn(req: Request, res: Response) {
      if (!auth.clientId || !req.is('application/json')) return res.sendStatus(400);
      const nonce = readCookie(req, nonceCookie);
      const credential = req.body?.credential;
      if (!nonce || typeof credential !== 'string') return res.sendStatus(400);
      res.clearCookie(nonceCookie, cookieOptions);
      const google = await auth.verifyGoogleCredential(credential, nonce);
      if (!google) return res.sendStatus(401);
      const token = await auth.signIn(google, readCookie(req, sessionCookie));
      if (!token) return res.sendStatus(403);
      res.cookie(sessionCookie, token, { ...cookieOptions, maxAge: sessionMaxAgeMs });
      res.sendStatus(204);
    },

    async signOut(req: Request, res: Response) {
      const token = readCookie(req, sessionCookie);
      if (token) await auth.signOut(token);
      res.clearCookie(sessionCookie, cookieOptions);
      res.sendStatus(204);
    },

    me(_req: Request, res: Response) {
      res.json({ success: true, data: res.locals.user });
    },
  };
}
