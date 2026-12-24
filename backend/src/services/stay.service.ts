import type { CheckInInput, TransferInput } from '../models/dorm.model.js';
import { isIsoDate, todayVn } from '../utils/dates.js';
import { constraintError, HttpError } from '../utils/httpError.js';

// A stay covers [check_in, check_out): on transfer the old stay ends on the day the new one starts.
const staysSql = `
  SELECT s.id, s.registration_id AS registrationId, st.student_code AS studentCode, u.full_name AS studentName,
    u.phone, st.faculty, st.emergency_name AS emergencyName, st.emergency_phone AS emergencyPhone,
    t.code AS buildingCode, r.id AS roomId, r.room_code AS roomCode, r.floor, b.id AS bedId, b.bed_code AS bedCode,
    s.check_in AS checkIn, s.check_out AS checkOut, s.status, s.monthly_price AS monthlyPrice,
    s.transfer_reason AS transferReason,
    (SELECT COUNT(*) FROM invoices i WHERE i.student_id=s.student_id AND i.status='UNPAID') AS unpaidInvoices
  FROM stays s JOIN students st ON st.id=s.student_id JOIN users u ON u.id=st.user_id
  JOIN beds b ON b.id=s.bed_id JOIN rooms r ON r.id=b.room_id JOIN buildings t ON t.id=r.building_id`;

// Notifies the stay's student, reading the new stay so the row only appears if the stay was written.
const stayNoticeSql = `
  INSERT INTO notifications(id,user_id,type,message,reference,created_at)
  SELECT ?, st.user_id, ?, t.code || ' · ' || r.room_code || ' · ' || b.bed_code, s.id, ?
  FROM stays s JOIN students st ON st.id=s.student_id JOIN beds b ON b.id=s.bed_id
  JOIN rooms r ON r.id=b.room_id JOIN buildings t ON t.id=r.building_id WHERE s.id=?`;

function checkDate(date: string, notBefore?: string) {
  if (!isIsoDate(date) || date > todayVn() || (notBefore && date < notBefore)) {
    throw new HttpError(400, 'INVALID_DATE');
  }
}

export function createStayService(db: D1Database) {
  async function write(statements: D1PreparedStatement[]) {
    try {
      return await db.batch(statements);
    } catch (error) {
      throw constraintError(error) ?? error;
    }
  }

  return {
    async roomBeds(roomId: string) {
      const room = await db.prepare('SELECT 1 FROM rooms WHERE id=?').bind(roomId).first();
      if (!room) throw new HttpError(404);
      const { results } = await db.prepare(`
        SELECT b.id, b.bed_code AS bedCode, b.maintenance, s.id AS stayId, s.registration_id AS registrationId,
          st.student_code AS studentCode, u.full_name AS studentName, st.faculty, u.phone,
          st.emergency_name AS emergencyName, st.emergency_phone AS emergencyPhone, s.check_in AS checkIn,
          s.monthly_price AS monthlyPrice
        FROM beds b LEFT JOIN stays s ON s.bed_id=b.id AND s.status='ACTIVE'
        LEFT JOIN students st ON st.id=s.student_id LEFT JOIN users u ON u.id=st.user_id
        WHERE b.room_id=? ORDER BY b.bed_code`).bind(roomId).all();
      return results;
    },

    /**
     * The room of the student's active stay. Roommates are shown by name and faculty only:
     * student code, phone and emergency contact stay with the ADMIN views.
     */
    async myRoom(userId: string) {
      const room = await db.prepare(`
        SELECT r.id AS roomId, r.room_code AS roomCode, t.code AS buildingCode, r.floor, r.room_type AS roomType,
          b.id AS myBedId
        FROM stays s JOIN students st ON st.id=s.student_id JOIN beds b ON b.id=s.bed_id
        JOIN rooms r ON r.id=b.room_id JOIN buildings t ON t.id=r.building_id
        WHERE st.user_id=? AND s.status='ACTIVE'`).bind(userId)
        .first<{ roomId: string; roomCode: string; buildingCode: string; floor: number; roomType: string; myBedId: string }>();
      if (!room) return null;
      const { results } = await db.prepare(`
        SELECT b.id, b.bed_code AS bedCode, b.maintenance, u.full_name AS studentName, st.faculty
        FROM beds b LEFT JOIN stays s ON s.bed_id=b.id AND s.status='ACTIVE'
        LEFT JOIN students st ON st.id=s.student_id LEFT JOIN users u ON u.id=st.user_id
        WHERE b.room_id=? ORDER BY b.bed_code`).bind(room.roomId).all<{ id: string }>();
      const { myBedId, ...info } = room;
      return { ...info, beds: results.map((bed) => ({ ...bed, mine: bed.id === myBedId ? 1 : 0 })) };
    },

    /** Free beds the application's student may take, applying the same rules as the valid_stay trigger. */
    async availableBeds(registrationId: string) {
      const { results } = await db.prepare(`
        SELECT b.id, b.bed_code AS bedCode, r.id AS roomId, r.room_code AS roomCode, r.floor,
          r.room_type AS roomType, r.monthly_price AS monthlyPrice, t.code AS buildingCode,
          CASE WHEN t.id=g.building_id AND r.room_type=g.desired_room_type THEN 1 ELSE 0 END AS preferred
        FROM registrations g JOIN students s ON s.id=g.student_id
        JOIN buildings t ON t.is_active=1
        JOIN rooms r ON r.building_id=t.id AND r.maintenance=0
        JOIN beds b ON b.room_id=r.id AND b.maintenance=0
        WHERE g.id=? AND g.status='APPROVED'
          AND s.gender=CASE WHEN t.gender_type='MIXED' THEN r.gender_type ELSE t.gender_type END
          AND NOT EXISTS (SELECT 1 FROM stays x WHERE x.bed_id=b.id AND x.status='ACTIVE')
        ORDER BY preferred DESC, t.code, r.room_code, b.bed_code LIMIT 200`).bind(registrationId).all();
      return results;
    },

    /** Sets a bed's maintenance flag and, when given, its code; codes stay unique within the room. */
    async updateBed(bedId: string, input: { maintenance: boolean; bedCode?: string }) {
      try {
        const result = await db.prepare('UPDATE beds SET maintenance=?, bed_code=COALESCE(?, bed_code) WHERE id=?')
          .bind(input.maintenance ? 1 : 0, input.bedCode ?? null, bedId).run();
        if (!result.meta.changes) throw new HttpError(404);
      } catch (error) {
        if (String(error).includes('UNIQUE constraint failed')) throw new HttpError(409, 'BED_EXISTS');
        throw error;
      }
    },

    /** ADMIN lists stays by status (ACTIVE by default); a student gets their own history. */
    async list(ownerUserId: string | null, status: string) {
      const query = ownerUserId
        ? db.prepare(staysSql + ' WHERE st.user_id=? ORDER BY s.check_in DESC').bind(ownerUserId)
        : db.prepare(staysSql + ' WHERE s.status=? ORDER BY t.code, r.room_code, b.bed_code').bind(status);
      return (await query.all()).results;
    },

    async checkIn(input: CheckInInput) {
      const date = input.checkIn ?? todayVn();
      checkDate(date);
      const id = crypto.randomUUID();
      const [insert] = await write([
        db.prepare(`INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status)
          SELECT ?, g.id, g.student_id, b.id, ?, r.monthly_price, 'ACTIVE'
          FROM registrations g, beds b JOIN rooms r ON r.id=b.room_id
          WHERE g.id=? AND b.id=? AND g.status='APPROVED'
            AND NOT EXISTS (SELECT 1 FROM stays x WHERE x.registration_id=g.id)`)
          .bind(id, date, input.registrationId, input.bedId),
        db.prepare(stayNoticeSql).bind(crypto.randomUUID(), 'CHECKED_IN', new Date().toISOString(), id),
      ]);
      if (insert.meta.changes) return { id };
      const [registration, bed] = await Promise.all([
        db.prepare('SELECT 1 FROM registrations WHERE id=?').bind(input.registrationId).first(),
        db.prepare('SELECT 1 FROM beds WHERE id=?').bind(input.bedId).first(),
      ]);
      throw registration && bed ? new HttpError(409, 'REGISTRATION_NOT_READY') : new HttpError(404);
    },

    /** Ends the active stay and opens one on the new bed in a single write. Repair tickets stay with the old room. */
    async transfer(stayId: string, input: TransferInput) {
      const old = await db.prepare('SELECT bed_id AS bedId, check_in AS checkIn, status FROM stays WHERE id=?')
        .bind(stayId).first<{ bedId: string; checkIn: string; status: string }>();
      if (!old) throw new HttpError(404);
      if (old.status !== 'ACTIVE') throw new HttpError(409, 'STAY_CLOSED');
      checkDate(input.transferDate, old.checkIn);
      if (input.bedId === old.bedId) throw new HttpError(400, 'SAME_BED');
      if (!(await db.prepare('SELECT 1 FROM beds WHERE id=?').bind(input.bedId).first())) throw new HttpError(404);

      const id = crypto.randomUUID();
      const [update] = await write([
        db.prepare(`UPDATE stays SET status='TRANSFERRED', check_out=?, transfer_reason=? WHERE id=? AND status='ACTIVE'`)
          .bind(input.transferDate, input.reason, stayId),
        // Opens the new stay only from the row this request just closed, never from an older transfer.
        db.prepare(`INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status)
          SELECT ?, o.registration_id, o.student_id, b.id, o.check_out, r.monthly_price, 'ACTIVE'
          FROM stays o, beds b JOIN rooms r ON r.id=b.room_id
          WHERE o.id=? AND o.status='TRANSFERRED' AND o.check_out=? AND b.id=?
            AND NOT EXISTS (SELECT 1 FROM stays x WHERE x.registration_id=o.registration_id
              AND x.id<>o.id AND x.check_in>=o.check_out)`)
          .bind(id, stayId, input.transferDate, input.bedId),
        db.prepare(stayNoticeSql).bind(crypto.randomUUID(), 'TRANSFERRED', new Date().toISOString(), id),
      ]);
      if (!update.meta.changes) throw new HttpError(409, 'STAY_CLOSED');
      return { fromStayId: stayId, toStayId: id };
    },
  };
}

export type StayService = ReturnType<typeof createStayService>;
