import type { CreateRegistrationInput } from '../models/dorm.model.js';
import { openSemesters, semesterRange } from '../utils/dates.js';
import { HttpError } from '../utils/httpError.js';

// Room types a student may pick, per building: active, in the student's zone (a mixed building counts per room).
// Price and capacity ranges come from the rooms; free beds are open beds with no active stay right now.
const zoneRoomTypesSql = `
  SELECT b.id, b.code, b.name, r.room_type AS type,
    MIN(r.monthly_price) AS priceFrom, MAX(r.monthly_price) AS priceTo,
    MIN(r.capacity) AS capacityFrom, MAX(r.capacity) AS capacityTo,
    SUM(CASE WHEN x.id IS NOT NULL AND x.maintenance=0 AND r.maintenance=0
      AND NOT EXISTS (SELECT 1 FROM stays s WHERE s.bed_id=x.id AND s.status='ACTIVE') THEN 1 ELSE 0 END) AS freeBeds
  FROM buildings b JOIN rooms r ON r.building_id=b.id LEFT JOIN beds x ON x.room_id=r.id
  WHERE b.is_active=1 AND (b.gender_type=? OR (b.gender_type='MIXED' AND r.gender_type=?))
  GROUP BY b.id, r.room_type ORDER BY b.code, priceFrom, r.room_type`;

const listSql = `
  SELECT g.id, st.student_code AS studentCode, u.full_name AS studentName, st.gender, st.faculty, u.phone,
    g.building_id AS buildingId, b.code AS buildingCode, g.desired_room_type AS desiredRoomType,
    g.semester, g.priority_group AS priorityGroup, g.note, g.status, g.reject_reason AS rejectReason, g.review_note AS reviewNote, g.submitted_at AS submittedAt,
    g.reviewed_at AS reviewedAt,
    CASE WHEN g.status='APPROVED'
      AND NOT EXISTS (SELECT 1 FROM stays x WHERE x.registration_id=g.id)
      AND NOT EXISTS (SELECT 1 FROM stays a WHERE a.student_id=g.student_id AND a.status='ACTIVE')
      THEN 1 ELSE 0 END AS needsBed
  FROM registrations g JOIN students st ON st.id=g.student_id JOIN users u ON u.id=st.user_id
  JOIN buildings b ON b.id=g.building_id`;

type RoomTypeRow = {
  id: string; code: string; name: string; type: string;
  priceFrom: number; priceTo: number; capacityFrom: number; capacityTo: number; freeBeds: number;
};

export function createRegistrationService(db: D1Database) {
  async function zoneOf(userId: string) {
    const student = await db.prepare('SELECT id, gender FROM students WHERE user_id=?')
      .bind(userId).first<{ id: string; gender: string | null }>();
    if (!student?.gender) throw new HttpError(409, 'PROFILE_REQUIRED');
    return student as { id: string; gender: string };
  }

  async function buildingsFor(gender: string) {
    const { results } = await db.prepare(zoneRoomTypesSql).bind(gender, gender).all<RoomTypeRow>();
    const buildings = new Map<string, { id: string; code: string; name: string; roomTypes: Omit<RoomTypeRow, 'id' | 'code' | 'name'>[] }>();
    for (const { id, code, name, ...roomType } of results) {
      const building = buildings.get(id) ?? { id, code, name, roomTypes: [] };
      building.roomTypes.push(roomType);
      buildings.set(id, building);
    }
    return [...buildings.values()];
  }

  return {
    async options(userId: string) {
      const student = await zoneOf(userId);
      return {
        semesters: openSemesters().map((code) => ({ code, ...semesterRange(code) })),
        buildings: await buildingsFor(student.gender),
      };
    },

    async create(userId: string, input: CreateRegistrationInput) {
      const student = await zoneOf(userId);
      if (!openSemesters().includes(input.semester)) throw new HttpError(400, 'INVALID_SEMESTER');
      const building = (await buildingsFor(student.gender)).find(b => b.id === input.buildingId);
      if (!building?.roomTypes.some((r) => r.type === input.desiredRoomType)) throw new HttpError(400, 'INVALID_CHOICE');
      const id = crypto.randomUUID();
      try {
        await db.prepare(`INSERT INTO registrations(id,student_id,building_id,desired_room_type,semester,priority_group,note,status,submitted_at)
          VALUES(?,?,?,?,?,?,?,'PENDING',?)`)
          .bind(id, student.id, input.buildingId, input.desiredRoomType, input.semester, input.priorityGroup, input.note,
            new Date().toISOString()).run();
      } catch (error) {
        if (String(error).includes('UNIQUE constraint failed')) throw new HttpError(409, 'DUPLICATE_REGISTRATION');
        throw error;
      }
      return { id };
    },

    /** ADMIN sees every application; a student sees only their own. */
    async list(ownerUserId: string | null) {
      const query = ownerUserId
        ? db.prepare(listSql + ' WHERE st.user_id=? ORDER BY g.submitted_at DESC').bind(ownerUserId)
        : db.prepare(listSql + ' ORDER BY g.submitted_at DESC');
      return (await query.all()).results;
    },

    /**
     * Decides a PENDING application and notifies the student in the same write.
     * A rejection carries its reason; an approval may carry the reviewer's note, sent with the notice.
     */
    async review(adminId: string, id: string, decision: 'APPROVED' | 'REJECTED', reason: string | null, note: string | null) {
      const at = new Date().toISOString();
      const [update] = await db.batch([
        db.prepare(`UPDATE registrations SET status=?, reviewed_by_id=?, reviewed_at=?, reject_reason=?, review_note=?
          WHERE id=? AND status='PENDING'`).bind(decision, adminId, at, reason, note, id),
        db.prepare(`INSERT INTO notifications(id,user_id,type,message,note,reference,created_at)
          SELECT ?, s.user_id, ?, CASE WHEN g.status='REJECTED' THEN g.reject_reason ELSE g.semester END, g.review_note, g.id, ?
          FROM registrations g JOIN students s ON s.id=g.student_id
          WHERE g.id=? AND g.status=? AND g.reviewed_by_id=? AND g.reviewed_at=?`)
          .bind(crypto.randomUUID(), decision === 'APPROVED' ? 'REGISTRATION_APPROVED' : 'REGISTRATION_REJECTED',
            at, id, decision, adminId, at),
      ]);
      if (update.meta.changes) return;
      const exists = await db.prepare('SELECT 1 FROM registrations WHERE id=?').bind(id).first();
      throw exists ? new HttpError(409, 'ALREADY_REVIEWED') : new HttpError(404);
    },
  };
}

export type RegistrationService = ReturnType<typeof createRegistrationService>;
