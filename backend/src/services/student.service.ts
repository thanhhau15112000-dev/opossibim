import type { StudentProfileInput } from '../models/dorm.model.js';
import { HttpError } from '../utils/httpError.js';

export function createStudentService(db: D1Database) {
  const getOwn = (userId: string) => db.prepare(`
    SELECT s.student_code AS studentCode, s.gender, s.faculty, u.phone,
      s.emergency_name AS emergencyName, s.emergency_phone AS emergencyPhone
    FROM users u JOIN students s ON s.user_id=u.id WHERE u.id=?`).bind(userId).first();

  return {
    getOwn,

    /** Student code and gender are set once; the zone check depends on them. Contact details stay editable. */
    async saveOwn(userId: string, input: StudentProfileInput) {
      const existing = await db.prepare('SELECT student_code AS code, gender FROM students WHERE user_id=?')
        .bind(userId).first<{ code: string; gender: string | null }>();
      if (existing && (existing.code !== input.studentCode || (existing.gender && existing.gender !== input.gender))) {
        throw new HttpError(409, 'PROFILE_LOCKED');
      }
      const student = existing
        ? db.prepare(`UPDATE students SET gender=coalesce(gender,?), faculty=?, emergency_name=?, emergency_phone=?
            WHERE user_id=?`).bind(input.gender, input.faculty, input.emergencyName, input.emergencyPhone, userId)
        : db.prepare(`INSERT INTO students(id,user_id,student_code,gender,faculty,emergency_name,emergency_phone)
            VALUES(?,?,?,?,?,?,?)`).bind(crypto.randomUUID(), userId, input.studentCode, input.gender,
            input.faculty, input.emergencyName, input.emergencyPhone);
      try {
        await db.batch([db.prepare('UPDATE users SET phone=? WHERE id=?').bind(input.phone, userId), student]);
      } catch (error) {
        if (String(error).includes('UNIQUE constraint failed')) throw new HttpError(409, 'STUDENT_CODE_TAKEN');
        throw error;
      }
      return getOwn(userId);
    },
  };
}

export type StudentService = ReturnType<typeof createStudentService>;
