import type { CreateRoomInput, UpdateRoomInput } from '../models/room.model.js';
import { HttpError } from '../utils/httpError.js';

// Occupancy comes from active stays. Never expose residents in this catalog.
const listRoomsSql = `
  SELECT r.id, b.id AS buildingId, b.code AS buildingCode, b.name AS buildingName,
    r.room_code AS roomCode, r.room_type AS roomType, r.floor,
    CASE WHEN b.gender_type='MIXED' THEN r.gender_type ELSE b.gender_type END AS genderType,
    r.capacity, r.monthly_price AS monthlyPrice, r.maintenance AS roomMaintenance,
    COUNT(b2.id) AS bedCount, COUNT(s.id) AS occupiedBeds,
    COALESCE(SUM(b2.maintenance),0) AS maintenanceBeds,
    CASE WHEN r.maintenance THEN 'MAINTENANCE'
      WHEN COUNT(s.id)=r.capacity THEN 'FULL'
      WHEN SUM(CASE WHEN b2.id IS NOT NULL AND b2.maintenance=0 AND s.id IS NULL THEN 1 ELSE 0 END)=0
      THEN 'MAINTENANCE' ELSE 'AVAILABLE' END AS status
  FROM rooms r JOIN buildings b ON b.id=r.building_id
  LEFT JOIN beds b2 ON b2.room_id=r.id
  LEFT JOIN stays s ON s.bed_id=b2.id AND s.status='ACTIVE'
  WHERE b.is_active=1 GROUP BY r.id ORDER BY b.code, r.room_code`;

// Each bed's state in bed-code order, so the room map can draw where people sleep. No resident data.
const bedStatesSql = `
  SELECT b.room_id AS roomId,
    CASE WHEN s.id IS NOT NULL THEN 'occupied' WHEN b.maintenance THEN 'maintenance' ELSE 'free' END AS state
  FROM beds b LEFT JOIN stays s ON s.bed_id=b.id AND s.status='ACTIVE'
  ORDER BY b.room_id, b.bed_code`;

export function createRoomService(db: D1Database) {
  return {
    async list() {
      const [rooms, beds] = await Promise.all([
        db.prepare(listRoomsSql).all<Record<string, unknown>>(),
        db.prepare(bedStatesSql).all<Record<string, unknown>>(),
      ]);
      const byRoom = new Map<unknown, unknown[]>();
      for (const bed of beds.results) byRoom.set(bed.roomId, [...(byRoom.get(bed.roomId) ?? []), bed.state]);
      return rooms.results.map((room) => ({ ...room, beds: byRoom.get(room.id) ?? [] }));
    },

    async create(input: CreateRoomInput) {
      const building = await db.prepare('SELECT id FROM buildings WHERE code=? AND is_active=1')
        .bind(input.buildingCode).first<{ id: string }>();
      if (!building) throw new HttpError(404, 'BUILDING_NOT_FOUND');
      const id = crypto.randomUUID();
      try {
        await db.batch([
          db.prepare('INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price) VALUES(?,?,?,?,?,?,?)')
            .bind(id, building.id, input.roomCode, input.floor, input.roomType, input.capacity, input.monthlyPrice),
          ...Array.from({ length: input.capacity }, (_, i) =>
            db.prepare('INSERT INTO beds(id,room_id,bed_code) VALUES(?,?,?)')
              .bind(crypto.randomUUID(), id, 'G-' + String(i + 1).padStart(2, '0'))),
        ]);
      } catch (error) {
        if (String(error).includes('UNIQUE constraint failed')) throw new HttpError(409, 'ROOM_EXISTS');
        throw error;
      }
      return { id, ...input };
    },

    /**
     * Edits a room. More beds are added as the next G-xx codes. Fewer beds remove the highest codes,
     * only when none of them was ever part of a stay. The price is copied into a stay at check-in,
     * so a new price applies to later check-ins and transfers, not to current residents.
     */
    async update(id: string, input: UpdateRoomInput) {
      const { results: beds } = await db.prepare('SELECT id, bed_code AS bedCode FROM beds WHERE room_id=? ORDER BY bed_code')
        .bind(id).all<{ id: string; bedCode: string }>();
      const room = await db.prepare('SELECT capacity FROM rooms WHERE id=?').bind(id).first<{ capacity: number }>();
      if (!room) throw new HttpError(404, 'ROOM_NOT_FOUND');

      const removed = beds.slice(input.capacity);
      if (removed.length > 0) {
        const marks = removed.map(() => '?').join(',');
        const used = await db.prepare(`SELECT 1 FROM stays WHERE bed_id IN (${marks}) LIMIT 1`)
          .bind(...removed.map((b) => b.id)).first();
        if (used) throw new HttpError(409, 'BEDS_IN_USE');
      }
      const taken = new Set(beds.map((b) => b.bedCode));
      const added: string[] = [];
      for (let n = 1; beds.length + added.length < input.capacity; n++) {
        const code = 'G-' + String(n).padStart(2, '0');
        if (!taken.has(code)) added.push(code);
      }

      try {
        await db.batch([
          ...removed.map((b) => db.prepare('DELETE FROM beds WHERE id=?').bind(b.id)),
          db.prepare('UPDATE rooms SET room_code=?, floor=?, room_type=?, capacity=?, monthly_price=?, maintenance=? WHERE id=?')
            .bind(input.roomCode, input.floor, input.roomType, input.capacity, input.monthlyPrice, input.maintenance ? 1 : 0, id),
          ...added.map((code) => db.prepare('INSERT INTO beds(id,room_id,bed_code) VALUES(?,?,?)').bind(crypto.randomUUID(), id, code)),
        ]);
      } catch (error) {
        if (String(error).includes('UNIQUE constraint failed')) throw new HttpError(409, 'ROOM_EXISTS');
        throw error;
      }
      return { id, ...input };
    },

    /** Deletes a room that never held a stay, a utility reading or a maintenance request. Otherwise use maintenance. */
    async remove(id: string) {
      const room = await db.prepare('SELECT 1 FROM rooms WHERE id=?').bind(id).first();
      if (!room) throw new HttpError(404, 'ROOM_NOT_FOUND');
      const history = await db.prepare(`SELECT
          EXISTS(SELECT 1 FROM stays s JOIN beds b ON b.id=s.bed_id WHERE b.room_id=?1)
          OR EXISTS(SELECT 1 FROM utility_readings WHERE room_id=?1)
          OR EXISTS(SELECT 1 FROM maintenance_requests WHERE room_id=?1) AS used`).bind(id).first<{ used: number }>();
      if (history?.used) throw new HttpError(409, 'ROOM_HAS_HISTORY');
      await db.batch([
        db.prepare('DELETE FROM beds WHERE room_id=?').bind(id),
        db.prepare('DELETE FROM rooms WHERE id=?').bind(id),
      ]);
    },
  };
}

export type RoomService = ReturnType<typeof createRoomService>;
