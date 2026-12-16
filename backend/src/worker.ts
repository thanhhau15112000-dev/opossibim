/// <reference types="@cloudflare/workers-types" />
import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import express from 'express';
import { googleAuth } from './googleAuth.js';
import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import { z } from 'zod';

type Bindings = { DB: D1Database; GOOGLE_CLIENT_ID: string; APP_ORIGIN: string };
const bindings = env as unknown as Bindings;
const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', express.json({ limit: '16kb' }));
googleAuth(app, bindings.DB, bindings.GOOGLE_CLIENT_ID, bindings.APP_ORIGIN);

app.get('/api/auth/me', (_req, res) => res.json({ success: true, data: res.locals.user }));
app.get('/api/rooms', async (_req, res) => {
  if (res.locals.user.role !== 'ADMIN') return res.sendStatus(403);
  const rooms = await drizzle(bindings.DB).all<Record<string, unknown>>(sql`
    SELECT r.id, b.code AS buildingCode, b.name AS buildingName,
      r.room_code AS roomCode, r.room_type AS roomType, r.floor,
      r.capacity, r.monthly_price AS monthlyPrice,
      COUNT(s.id) AS occupiedBeds,
      CASE WHEN r.maintenance THEN 'MAINTENANCE'
        WHEN COUNT(s.id)=r.capacity THEN 'FULL'
        WHEN SUM(CASE WHEN b2.id IS NOT NULL AND b2.maintenance=0 AND s.id IS NULL THEN 1 ELSE 0 END)=0
        THEN 'MAINTENANCE' ELSE 'AVAILABLE' END AS status
    FROM rooms r JOIN buildings b ON b.id=r.building_id
    LEFT JOIN beds b2 ON b2.room_id=r.id
    LEFT JOIN stays s ON s.bed_id=b2.id AND s.status='ACTIVE'
    WHERE b.is_active=1 GROUP BY r.id ORDER BY b.code, r.room_code`);
  res.json({ success: true, data: rooms.map(room => ({ ...room, occupants: [] })) });
});

const room = z.object({
  buildingCode: z.string().trim().min(1).max(32),
  roomCode: z.string().trim().min(2).max(20),
  floor: z.number().int().min(1).max(20).default(1),
  roomType: z.enum(['STANDARD_4','AC_4','SERVICE_2']).default('STANDARD_4'),
  capacity: z.number().int().min(1).max(12).default(4),
  monthlyPrice: z.number().int().nonnegative().default(800000),
});
app.post('/api/rooms', express.json({ limit: '16kb' }), async (req, res) => {
  if (res.locals.user.role !== 'ADMIN') return res.sendStatus(403);
  if (!req.is('application/json') || req.get('sec-fetch-site') === 'cross-site') return res.sendStatus(403);
  const result = room.safeParse(req.body);
  if (!result.success) return res.sendStatus(400);
  const r = result.data;
  const db = bindings.DB;
  const building = await db.prepare('SELECT id FROM buildings WHERE code=? AND is_active=1')
    .bind(r.buildingCode).first<{id:string}>();
  if (!building) return res.sendStatus(404);
  const id = crypto.randomUUID();
  try {
    await db.batch([
      db.prepare('INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price) VALUES(?,?,?,?,?,?,?)')
        .bind(id, building.id, r.roomCode, r.floor, r.roomType, r.capacity, r.monthlyPrice),
      ...Array.from({ length: r.capacity }, (_, i) =>
        db.prepare('INSERT INTO beds(id,room_id,bed_code) VALUES(?,?,?)')
          .bind(crypto.randomUUID(), id, 'G-' + String(i + 1).padStart(2, '0'))),
    ]);
  } catch (error) {
    if (String(error).includes('UNIQUE constraint failed')) return res.sendStatus(409);
    throw error;
  }
  res.status(201).json({ success: true, data: { id, ...r } });
});
app.use((_req, res) => res.sendStatus(404));
app.use(((error, _req, res, _next) => {
  res.sendStatus(error.status === 400 ? 400 : 500);
}) as express.ErrorRequestHandler);
app.listen(3000);
export default httpServerHandler({ port: 3000 });
