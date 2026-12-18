import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import express from 'express';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { z } from 'zod';
import { googleAuth } from './dist/googleAuth.js';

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

// 2. Mount Express app matching backend/src/worker.ts routes
const app = express();
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', express.json({ limit: '16kb' }));
const origin = 'https://staging.opossibim.test';
googleAuth(app, d1, 'test-client-id', origin);

app.get('/api/auth/me', (_req, res) => res.json({ success: true, data: res.locals.user }));

app.get('/api/rooms', (_req, res) => {
  if (res.locals.user.role !== 'ADMIN') return res.sendStatus(403);
  const rows = db
    .prepare(
      `SELECT r.id, b.code AS buildingCode, b.name AS buildingName,
        r.room_code AS roomCode, r.room_type AS roomType, r.floor,
        r.capacity, r.monthly_price AS monthlyPrice,
        (SELECT COUNT(*) FROM beds WHERE room_id = r.id) AS bedCount
      FROM rooms r JOIN buildings b ON b.id = r.building_id
      WHERE b.is_active = 1 ORDER BY b.code, r.room_code`,
    )
    .all();
  res.json({ success: true, data: rows });
});

const roomSchema = z.object({
  buildingCode: z.string().trim().min(1).max(32),
  roomCode: z.string().trim().min(2).max(20),
  floor: z.number().int().min(1).max(20).default(1),
  roomType: z.enum(['STANDARD_4', 'AC_4', 'SERVICE_2']).default('STANDARD_4'),
  capacity: z.number().int().min(1).max(12).default(4),
  monthlyPrice: z.number().int().nonnegative().default(800000),
});

app.post('/api/rooms', express.json({ limit: '16kb' }), (req, res) => {
  if (res.locals.user.role !== 'ADMIN') return res.sendStatus(403);
  const parsed = roomSchema.safeParse(req.body);
  if (!parsed.success) return res.sendStatus(400);
  const r = parsed.data;
  const building = db
    .prepare('SELECT id FROM buildings WHERE code = ? AND is_active = 1')
    .get(r.buildingCode);
  if (!building) return res.sendStatus(404);

  const id = crypto.randomUUID();
  try {
    db.prepare(
      'INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price) VALUES(?,?,?,?,?,?,?)',
    ).run(id, building.id, r.roomCode, r.floor, r.roomType, r.capacity, r.monthlyPrice);
    for (let i = 0; i < r.capacity; i++) {
      db.prepare('INSERT INTO beds(id,room_id,bed_code) VALUES(?,?,?)').run(
        crypto.randomUUID(),
        id,
        `G-${String(i + 1).padStart(2, '0')}`,
      );
    }
  } catch (error) {
    if (String(error).includes('UNIQUE constraint failed')) return res.sendStatus(409);
    throw error;
  }
  res.status(201).json({ success: true, data: { id, ...r } });
});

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
