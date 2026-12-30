import type {
  NotificationType,
  RosterImportInput,
  StudentProfileInput,
  VerifyStudentInput,
} from '../models/dorm.model.js';
import { HttpError } from '../utils/httpError.js';

interface RosterRow {
  studentCode: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE';
  faculty: string;
  className: string | null;
  email: string | null;
  status: 'ACTIVE' | 'GRADUATED' | 'SUSPENDED';
}

function compareWithRoster(
  userName: string,
  input: StudentProfileInput,
  roster: RosterRow | null,
): { status: 'PENDING' | 'MATCHED' | 'MISMATCH'; note: string | null } {
  if (!roster) return { status: 'PENDING', note: 'NOT_IN_ROSTER' };
  const diffs: string[] = [];
  if (roster.status !== 'ACTIVE') diffs.push(`STATUS:${roster.status}`);
  if (roster.gender !== input.gender) diffs.push('GENDER_MISMATCH');
  if (roster.faculty.trim().toLowerCase() !== input.faculty.trim().toLowerCase()) {
    diffs.push('FACULTY_MISMATCH');
  }
  if (userName.trim().toLowerCase() !== roster.fullName.trim().toLowerCase()) {
    diffs.push('NAME_MISMATCH');
  }
  return diffs.length === 0
    ? { status: 'MATCHED', note: null }
    : { status: 'MISMATCH', note: diffs.join(', ') };
}

export function createStudentService(db: D1Database) {
  const getOwn = (userId: string) => db.prepare(`
    SELECT s.id, s.student_code AS studentCode, s.gender, s.faculty, u.phone, u.email, u.full_name AS fullName,
      s.emergency_name AS emergencyName, s.emergency_phone AS emergencyPhone,
      s.verification_status AS verificationStatus, s.card_checked_at AS cardCheckedAt,
      s.verification_note AS verificationNote
    FROM users u JOIN students s ON s.user_id=u.id WHERE u.id=?`).bind(userId).first();

  return {
    getOwn,

    /** Student code and gender are set once; the zone check depends on them. Contact details stay editable. */
    async saveOwn(userId: string, input: StudentProfileInput) {
      const user = await db.prepare('SELECT full_name AS fullName FROM users WHERE id=?')
        .bind(userId).first<{ fullName: string }>();
      const existing = await db.prepare('SELECT student_code AS code, gender, verification_status AS vStatus FROM students WHERE user_id=?')
        .bind(userId).first<{ code: string; gender: string | null; vStatus: string }>();
      if (existing && (existing.code !== input.studentCode || (existing.gender && existing.gender !== input.gender))) {
        throw new HttpError(409, 'PROFILE_LOCKED');
      }

      const roster = await db.prepare(`
        SELECT student_code AS studentCode, full_name AS fullName, gender, faculty,
          class_name AS className, email, status
        FROM school_roster WHERE student_code=?`).bind(input.studentCode).first<RosterRow>();

      // Preserve VERIFIED if ADMIN already checked the student's physical ID card.
      const compared = existing?.vStatus === 'VERIFIED'
        ? { status: 'VERIFIED' as const, note: null }
        : compareWithRoster(user?.fullName ?? '', input, roster);

      const student = existing
        ? db.prepare(`UPDATE students SET gender=coalesce(gender,?), faculty=?, emergency_name=?, emergency_phone=?,
            verification_status=?, verification_note=?
            WHERE user_id=?`).bind(input.gender, input.faculty, input.emergencyName, input.emergencyPhone,
            compared.status, compared.note, userId)
        : db.prepare(`INSERT INTO students(id,user_id,student_code,gender,faculty,emergency_name,emergency_phone,verification_status,verification_note)
            VALUES(?,?,?,?,?,?,?,?,?)`).bind(crypto.randomUUID(), userId, input.studentCode, input.gender,
            input.faculty, input.emergencyName, input.emergencyPhone, compared.status, compared.note);
      try {
        await db.batch([db.prepare('UPDATE users SET phone=? WHERE id=?').bind(input.phone, userId), student]);
      } catch (error) {
        if (String(error).includes('UNIQUE constraint failed')) throw new HttpError(409, 'STUDENT_CODE_TAKEN');
        throw error;
      }
      return getOwn(userId);
    },

    async importRoster(input: RosterImportInput) {
      const importedAt = new Date().toISOString();
      const statements = input.records.map((r) =>
        db.prepare(`INSERT INTO school_roster(student_code, full_name, gender, faculty, class_name, email, status, imported_at)
          VALUES(?,?,?,?,?,?,?,?)
          ON CONFLICT(student_code) DO UPDATE SET
            full_name=excluded.full_name, gender=excluded.gender, faculty=excluded.faculty,
            class_name=excluded.class_name, email=excluded.email, status=excluded.status,
            imported_at=excluded.imported_at`)
          .bind(r.studentCode, r.fullName, r.gender, r.faculty, r.className, r.email, r.status, importedAt));
      await db.batch(statements);
      return { imported: input.records.length };
    },

    async listRoster(search: string) {
      const q = search.trim();
      if (!q) {
        const { results } = await db.prepare(`
          SELECT student_code AS studentCode, full_name AS fullName, gender, faculty,
            class_name AS className, email, status, imported_at AS importedAt
          FROM school_roster ORDER BY student_code LIMIT 200`).all();
        return results;
      }
      const pattern = `%${q}%`;
      const { results } = await db.prepare(`
        SELECT student_code AS studentCode, full_name AS fullName, gender, faculty,
          class_name AS className, email, status, imported_at AS importedAt
        FROM school_roster WHERE student_code LIKE ? OR full_name LIKE ? OR faculty LIKE ?
        ORDER BY student_code LIMIT 200`).bind(pattern, pattern, pattern).all();
      return results;
    },

    async listForVerification() {
      const { results } = await db.prepare(`
        SELECT s.id, s.student_code AS studentCode, u.full_name AS fullName, u.email, u.phone,
          s.gender, s.faculty, s.verification_status AS verificationStatus,
          s.card_checked_at AS cardCheckedAt, s.verification_note AS verificationNote,
          r.full_name AS rosterName, r.gender AS rosterGender, r.faculty AS rosterFaculty,
          r.class_name AS rosterClassName, r.status AS rosterStatus
        FROM students s
        JOIN users u ON u.id=s.user_id
        LEFT JOIN school_roster r ON r.student_code=s.student_code
        ORDER BY CASE s.verification_status
          WHEN 'MISMATCH' THEN 0 WHEN 'PENDING' THEN 1 WHEN 'MATCHED' THEN 2 ELSE 3 END,
          s.student_code`).all();
      return results;
    },

    async verifyCard(adminId: string, studentId: string, input: VerifyStudentInput) {
      const student = await db.prepare(`
        SELECT s.id, s.user_id AS userId, s.student_code AS studentCode
        FROM students s WHERE s.id=?`).bind(studentId).first<{ id: string; userId: string; studentCode: string }>();
      if (!student) throw new HttpError(404);

      const now = new Date().toISOString();
      const noticeType: NotificationType = input.decision === 'VERIFIED' ? 'STUDENT_VERIFIED' : 'STUDENT_MISMATCH';
      await db.batch([
        db.prepare(`UPDATE students
          SET verification_status=?, card_checked_at=?, card_checked_by_id=?, verification_note=?
          WHERE id=?`).bind(input.decision, now, adminId, input.note, studentId),
        db.prepare(`INSERT INTO notifications(id,user_id,type,message,note,reference,created_at)
          VALUES(?,?,?,?,?,?,?)`).bind(crypto.randomUUID(), student.userId, noticeType, student.studentCode, input.note, studentId, now),
      ]);
      return { id: studentId, verificationStatus: input.decision, cardCheckedAt: now };
    },
  };
}

export type StudentService = ReturnType<typeof createStudentService>;
