import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserRole } from '../models/user.model.js';
import type { AuthService } from '../services/auth.service.js';

export const sessionCookie = '__Host-ktx';
export const nonceCookie = '__Host-ktx-nonce';
export const cookieOptions = { secure: true, httpOnly: true, sameSite: 'lax' as const, path: '/' };

export const readCookie = (req: Request, key: string) =>
  req.get('cookie')?.split(/;\s*/).find(v => v.startsWith(key + '='))?.slice(key.length + 1);

/** Rejects state-changing requests that do not come from the app's own origin. */
export const sameOrigin = (origin: string): RequestHandler => (req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method) && (!origin || req.get('origin') !== origin)) {
    return res.sendStatus(403);
  }
  next();
};

export const requireSession = (auth: AuthService): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    const token = readCookie(req, sessionCookie);
    if (!token) return res.sendStatus(401);
    const user = await auth.findSessionUser(token);
    if (!user) return res.sendStatus(401);
    if (!user.active) return res.sendStatus(403);
    res.locals.user = user;
    next();
  };

export const requireRole = (...roles: UserRole[]): RequestHandler => (_req, res, next) => {
  if (!roles.includes(res.locals.user.role)) return res.sendStatus(403);
  next();
};
