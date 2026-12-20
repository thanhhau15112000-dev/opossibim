import type { CreateRoomInput } from '../models/room.model.js';
import { HttpError } from '../utils/httpError.js';

// Occupancy comes from active stays. Never expose residents in this catalog.
const listRoomsSql = `
  SELECT r.id, b.id AS buildingId, b.code AS buildingCode, b.name AS buildingName,
    r.room_code AS roomCode, r.room_type AS roomType, r.floor,
    CASE WHEN b.gender_type='MIXED' THEN r.gender_type ELSE b.gender_type END AS genderType,
    r.capacity, r.monthly_price AS monthlyPrice,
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

export function createRoomService(db: D1Database) {
  return {
    async list() {
      const { results } = await db.prepare(listRoomsSql).all<Record<string, unknown>>();
      return results;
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
  };
}

export type RoomService = ReturnType<typeof createRoomService>;
