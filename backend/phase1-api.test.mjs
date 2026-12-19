import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { createApp } from './dist/app.js';

// 1. Initialize in-memory D1 with all migrations + staging seed
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
for (const file of readdirSync('d1').sort()) {
  db.exec(readFileSync(`d1/${file}`, 'utf8'));
}
db.exec(readFileSync('seed-staging.sql', 'utf8'));

const d1 = {
  prepare(sqlText) {
    const statement = db.prepare(sqlText);
    return {
      bind(...args) {
        return {
          run: () => ({ meta: statement.run(...args) }),
          first: () => statement.get(...args),
          all: () => ({ results: statement.all(...args) }),
        };
      },
      all: () => ({ results: statement.all() }),
    };
  },
  batch: (list) => list.map((q) => q.run()),
};

// 2. Mount the real API app on the in-memory D1
const origin = 'https://staging.opossibim.test';
const app = createApp({ db: d1, googleClientId: 'test-client-id', appOrigin: origin });

// 3. Setup signed JWT helper for Google Auth
const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'p1-key', alg: 'RS256' };
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  assert.equal(String(url), 'https://www.googleapis.com/oauth2/v3/certs');
  return Response.json({ keys: [jwk] });
};

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

const callApi = (path, { method = 'GET', cookie = '', body } = {}) =>
  originalFetch(`${baseUrl}${path}`, {
    method,
    headers: {
      cookie,
      origin,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

const getCookie = (res) => res.headers.getSetCookie().at(-1).split(';')[0];

async function loginRole(sub, email, hd = 'itc.edu.vn') {
  const ch = await callApi('/api/auth/google');
  const { nonce } = await ch.json();
  const credential = await new SignJWT({ sub, email, nonce, email_verified: true, ...(hd ? { hd } : {}) })
    .setProtectedHeader({ alg: 'RS256', kid: 'p1-key' })
    .setIssuedAt()
    .setExpirationTime('3m')
    .setAudience('test-client-id')
    .setIssuer('https://accounts.google.com')
    .sign(privateKey);
  const authRes = await callApi('/api/auth/google', {
    method: 'POST',
    cookie: getCookie(ch),
    body: { credential },
  });
  assert.equal(authRes.status, 204);
  return getCookie(authRes);
}

try {
  // Seed ADMIN & TECHNICIAN users (STUDENT auto-created on first Google sign-in)
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-adm','admin@itc.edu.vn','Admin','ADMIN')").run();
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-tech','tech@itc.edu.vn','Tech','TECHNICIAN')").run();

  // TC1: /api/health returns 200 without auth
  const healthRes = await callApi('/api/health');
  assert.equal(healthRes.status, 200);
  assert.deepEqual(await healthRes.json(), { status: 'ok' });
  console.log('TC01. GET /api/health (200 OK): PASS');

  // TC2: Unauthenticated /api/auth/me and /api/rooms return 401
  assert.equal((await callApi('/api/auth/me')).status, 401);
  assert.equal((await callApi('/api/rooms')).status, 401);
  console.log('TC02. Unauthenticated /api/auth/me & /api/rooms (401): PASS');

  // TC3: Sign in all 3 roles
  const adminCookie = await loginRole('sub-admin', 'admin@itc.edu.vn');
  const techCookie = await loginRole('sub-tech', 'tech@itc.edu.vn');
  const studentCookie = await loginRole('sub-sv', 'sv.new@itc.edu.vn');
  assert.equal((await (await callApi('/api/auth/me', { cookie: adminCookie })).json()).data.role, 'ADMIN');
  assert.equal((await (await callApi('/api/auth/me', { cookie: techCookie })).json()).data.role, 'TECHNICIAN');
  assert.equal((await (await callApi('/api/auth/me', { cookie: studentCookie })).json()).data.role, 'STUDENT');
  console.log('TC03. Google sign-in & /api/auth/me for ADMIN, TECHNICIAN, STUDENT: PASS');

  // TC4: RBAC 403 — STUDENT & TECHNICIAN blocked from GET/POST /api/rooms
  assert.equal((await callApi('/api/rooms', { cookie: studentCookie })).status, 403);
  assert.equal((await callApi('/api/rooms', { cookie: techCookie })).status, 403);
  assert.equal(
    (await callApi('/api/rooms', {
      method: 'POST',
      cookie: studentCookie,
      body: { buildingCode: 'A', roomCode: 'A-999', capacity: 4 },
    })).status,
    403,
  );
  assert.equal(
    (await callApi('/api/rooms', {
      method: 'POST',
      cookie: techCookie,
      body: { buildingCode: 'A', roomCode: 'A-999', capacity: 4 },
    })).status,
    403,
  );
  console.log('TC04. RBAC blocks STUDENT & TECHNICIAN on /api/rooms (403): PASS');

  // TC5: ADMIN creates new room A-109 with 4 beds (201) and reads back from D1 (200)
  const createRes = await callApi('/api/rooms', {
    method: 'POST',
    cookie: adminCookie,
    body: { buildingCode: 'A', roomCode: 'A-109', floor: 1, roomType: 'STANDARD_4', capacity: 4, monthlyPrice: 800000 },
  });
  assert.equal(createRes.status, 201);
  const listRes = await callApi('/api/rooms', { cookie: adminCookie });
  assert.equal(listRes.status, 200);
  const { data: rooms } = await listRes.json();
  const createdRoom = rooms.find((r) => r.roomCode === 'A-109');
  assert.ok(createdRoom, 'Created room A-109 must exist in D1');
  assert.equal(createdRoom.bedCount, 4, 'Created room must have exactly 4 beds');
  console.log('TC05. ADMIN POST /api/rooms (201) + GET /api/rooms verifies 4 beds (200): PASS');

  // TC6: Duplicate roomCode in same building returns 409 Conflict
  const dupRes = await callApi('/api/rooms', {
    method: 'POST',
    cookie: adminCookie,
    body: { buildingCode: 'A', roomCode: 'A-109', capacity: 4 },
  });
  assert.equal(dupRes.status, 409);
  console.log('TC06. Duplicate room_code in same building returns 409 Conflict: PASS');

  // TC7: Invalid payload returns 400 Bad Request, unknown building returns 404 Not Found
  const badRes = await callApi('/api/rooms', {
    method: 'POST',
    cookie: adminCookie,
    body: { buildingCode: 'A', roomCode: 'X', capacity: 99 },
  });
  assert.equal(badRes.status, 400);
  const notFoundRes = await callApi('/api/rooms', {
    method: 'POST',
    cookie: adminCookie,
    body: { buildingCode: 'Z', roomCode: 'Z-101', capacity: 4 },
  });
  assert.equal(notFoundRes.status, 404);
  console.log('TC07. Validation error (400) & unknown building (404): PASS');

  console.log('✅ All 7 Phase 1 API & RBAC integration test cases PASSED!');
} finally {
  server.close();
  globalThis.fetch = originalFetch;
}
