import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import type { GoogleIdentity, SessionUser } from '../models/user.model.js';

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const sessionSeconds = 28800;

export const randomToken = () => crypto.randomUUID() + crypto.randomUUID();

async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

export function createAuthService(db: D1Database, clientId: string) {
  return {
    clientId,

    /** Returns verified Google claims, or null when the credential must be rejected. */
    async verifyGoogleCredential(credential: string, nonce: string): Promise<GoogleIdentity | null> {
      const claims = await jwtVerify(credential, keys, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: clientId, algorithms: ['RS256'], requiredClaims: ['sub', 'email', 'exp', 'iat'],
        maxTokenAge: '10m',
      }).then(r => r.payload).catch(() => null);
      if (!claims?.sub || claims.nonce !== nonce || claims.email_verified !== true ||
          typeof claims.email !== 'string' || !z.email().safeParse(claims.email).success) return null;
      const email = claims.email.toLowerCase();
      return {
        sub: claims.sub,
        email,
        name: typeof claims.name === 'string' ? claims.name : email,
        avatar: typeof claims.picture === 'string' ? claims.picture : null,
        // Only Google-managed addresses can claim a pre-provisioned identity by email.
        trusted: email.endsWith('@gmail.com') || (typeof claims.hd === 'string' && !!claims.hd),
      };
    },

    /** Creates a session and returns its token, or null when the account is locked or taken. */
    async signIn(google: GoogleIdentity, previousToken?: string) {
      const token = randomToken();
      const now = Math.floor(Date.now() / 1000);
      const [, , , inserted] = await db.batch([
        db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR id=?')
          .bind(now, previousToken ? await digest(previousToken) : ''),
        db.prepare(`INSERT INTO users(id,email,full_name,google_sub)
          SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM users WHERE google_sub=?)
          ON CONFLICT(email) DO UPDATE SET google_sub=excluded.google_sub
          WHERE users.google_sub IS NULL AND users.is_active=1 AND ?=1`)
          .bind(crypto.randomUUID(), google.email, google.name, google.sub, google.sub, google.trusted ? 1 : 0),
        db.prepare("UPDATE users SET avatar_url=?, last_login_at=datetime('now') WHERE google_sub=? AND is_active=1")
          .bind(google.avatar, google.sub),
        db.prepare('INSERT INTO sessions SELECT ?,id,?,? FROM users WHERE google_sub=? AND is_active=1')
          .bind(await digest(token), now, now + sessionSeconds, google.sub),
      ]);
      return inserted.meta.changes ? token : null;
    },

    async signOut(token: string) {
      await db.prepare('DELETE FROM sessions WHERE id=?').bind(await digest(token)).run();
    },

    async findSessionUser(token: string) {
      return db.prepare(`SELECT u.id,u.email,u.full_name AS fullName,u.phone,u.role,
        u.is_active AS active, s.student_code AS studentCode FROM sessions se
        JOIN users u ON se.user_id=u.id LEFT JOIN students s ON s.user_id=u.id
        WHERE se.id=? AND se.expires_at>unixepoch()`).bind(await digest(token)).first<SessionUser>();
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
export const sessionMaxAgeMs = sessionSeconds * 1000;
