import type { Express, Request } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const sessionKey = '__Host-ktx';
const nonceKey = '__Host-ktx-nonce';
const options = { secure: true, httpOnly: true, sameSite: 'lax' as const, path: '/' };
const random = () => crypto.randomUUID() + crypto.randomUUID();
const cookie = (req: Request, key: string) =>
  req.get('cookie')?.split(/;\s*/).find(v => v.startsWith(key + '='))?.slice(key.length + 1);
async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

export function googleAuth(app: Express, db: D1Database, clientId: string, origin: string) {
  app.use('/api', (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) && (!origin || req.get('origin') !== origin)) {
      return res.sendStatus(403);
    }
    next();
  });

  app.get('/api/auth/google', (_req, res) => {
    if (!clientId || !origin) return res.sendStatus(503);
    const nonce = random();
    res.cookie(nonceKey, nonce, { ...options, maxAge: 600000 });
    res.json({ clientId, nonce });
  });

  app.post('/api/auth/google', async (req, res) => {
    if (!clientId || !req.is('application/json')) return res.sendStatus(400);
    const nonce = cookie(req, nonceKey);
    const credential = req.body?.credential;
    if (!nonce || typeof credential !== 'string') return res.sendStatus(400);
    res.clearCookie(nonceKey, options);
    const claims = await jwtVerify(credential, keys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId, algorithms: ['RS256'], requiredClaims: ['sub','email','exp','iat'],
      maxTokenAge: '10m',
    }).then(r => r.payload).catch(() => null);
    if (!claims?.sub || claims.nonce !== nonce || claims.email_verified !== true ||
        typeof claims.email !== 'string' || !z.email().safeParse(claims.email).success)
      return res.sendStatus(401);
    const email = claims.email.toLowerCase();
    const name = typeof claims.name === 'string' ? claims.name : email;
    const avatar = typeof claims.picture === 'string' ? claims.picture : null;
    // Only Google-managed addresses can claim a pre-provisioned identity by email.
    const trusted = email.endsWith('@gmail.com') || (typeof claims.hd === 'string' && !!claims.hd);
    const sub = claims.sub;
    const token = random();
    const id = await digest(token);
    const now = Math.floor(Date.now() / 1000);
    const previous = cookie(req, sessionKey);
    const [, , , inserted] = await db.batch([
      db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR id=?')
        .bind(now, previous ? await digest(previous) : ''),
      db.prepare(`INSERT INTO users(id,email,full_name,google_sub)
        SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE google_sub=?)
        ON CONFLICT(email) DO UPDATE SET google_sub=excluded.google_sub
        WHERE users.google_sub IS NULL AND users.is_active=1 AND ?=1`)
        .bind(crypto.randomUUID(), email, name, sub, sub, trusted ? 1 : 0),
      db.prepare("UPDATE users SET avatar_url=?, last_login_at=datetime('now') WHERE google_sub=? AND is_active=1")
        .bind(avatar, sub),
      db.prepare('INSERT INTO sessions SELECT ?,id,?,? FROM users WHERE google_sub=? AND is_active=1')
        .bind(id, now, now + 28800, sub),
    ]);
    if (!inserted.meta.changes) return res.sendStatus(403);
    res.cookie(sessionKey, token, { ...options, maxAge: 28800000 });
    res.sendStatus(204);
  });

  app.post('/api/auth/logout', async (req, res) => {
    const token = cookie(req, sessionKey);
    if (token) await db.prepare('DELETE FROM sessions WHERE id=?').bind(await digest(token)).run();
    res.clearCookie(sessionKey, options);
    res.sendStatus(204);
  });

  app.use('/api', async (req, res, next) => {
    const token = cookie(req, sessionKey);
    if (!token) return res.sendStatus(401);
    const user = await db.prepare(`SELECT u.id,u.email,u.full_name AS fullName,u.phone,u.role,
      u.is_active AS active, s.student_code AS studentCode FROM sessions se
      JOIN users u ON se.user_id=u.id LEFT JOIN students s ON s.user_id=u.id
      WHERE se.id=? AND se.expires_at>unixepoch()`).bind(await digest(token)).first();
    if (!user) return res.sendStatus(401);
    if (!user.active) return res.sendStatus(403);
    res.locals.user = user;
    next();
  });
}
