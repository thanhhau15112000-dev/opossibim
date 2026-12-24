import { HttpError } from '../utils/httpError.js';

export function createNotificationService(db: D1Database) {
  return {
    async list(userId: string) {
      const { results } = await db.prepare(`SELECT id, type, message, note, reference, created_at AS createdAt,
        read_at AS readAt FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 100`).bind(userId).all();
      return results;
    },

    async markRead(userId: string, id: string) {
      const result = await db.prepare(`UPDATE notifications SET read_at=coalesce(read_at,?) WHERE id=? AND user_id=?`)
        .bind(new Date().toISOString(), id, userId).run();
      if (!result.meta.changes) throw new HttpError(404);
    },

    async markAllRead(userId: string) {
      await db.prepare('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL')
        .bind(new Date().toISOString(), userId).run();
    },
  };
}

export type NotificationService = ReturnType<typeof createNotificationService>;
