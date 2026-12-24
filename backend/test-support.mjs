// Shared harness: in-memory D1 stand-in with an atomic batch (as real D1), the real app, and Google sign-in.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { createApp } from './dist/app.js';

export function createTestDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const file of readdirSync('d1').sort()) db.exec(readFileSync(`d1/${file}`, 'utf8'));
  db.exec(readFileSync('seed-staging.sql', 'utf8'));
  const d1 = {
    prepare(sqlText) {
      const statement = db.prepare(sqlText);
      const bound = (args) => ({
        run: () => ({ meta: statement.run(...args) }),
        first: () => statement.get(...args) ?? null,
        all: () => ({ results: statement.all(...args) }),
      });
      return { bind: (...args) => bound(args), ...bound([]) };
    },
    batch(list) {
      db.exec('BEGIN');
      try {
        const results = list.map((q) => q.run());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, d1 };
}

export async function startApp(d1, config = {}) {
  const origin = 'https://staging.opossibim.test';
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256' };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://www.googleapis.com/oauth2/v3/certs');
    return Response.json({ keys: [jwk] });
  };
  const server = createApp({ db: d1, googleClientId: 'test-client-id', appOrigin: origin, ...config }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const call = (path, { method = 'GET', cookie = '', body } = {}) =>
    realFetch(`${baseUrl}${path}`, {
      method,
      headers: { cookie, origin, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  const cookieOf = (res) => res.headers.getSetCookie().at(-1).split(';')[0];

  async function login(sub, email) {
    const challenge = await call('/api/auth/google');
    const { nonce } = await challenge.json();
    const credential = await new SignJWT({ sub, email, nonce, email_verified: true, hd: 'itc.edu.vn' })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setIssuedAt().setExpirationTime('3m').setAudience('test-client-id')
      .setIssuer('https://accounts.google.com').sign(privateKey);
    const res = await call('/api/auth/google', { method: 'POST', cookie: cookieOf(challenge), body: { credential } });
    assert.equal(res.status, 204);
    return cookieOf(res);
  }

  return { call, login, baseUrl, fetch: realFetch, close: () => { globalThis.fetch = realFetch; server.close(); } };
}
