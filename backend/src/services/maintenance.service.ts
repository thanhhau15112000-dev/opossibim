import type { NotificationType } from '../models/dorm.model.js';
import type {
  CancelMaintenanceInput,
  CompleteMaintenanceInput,
  CreateMaintenanceInput,
} from '../models/maintenance.model.js';
import type { SessionUser } from '../models/user.model.js';
import { HttpError } from '../utils/httpError.js';

interface MaintenanceRow {
  id: string;
  ticketCode: string;
  roomId: string;
  roomCode: string;
  buildingCode: string;
  reporterId: string;
  reportedBy: string | null;
  sharedWithRoom: number;
  category: string;
  equipment: string;
  description: string;
  priority: 'low' | 'medium' | 'urgent';
  status: 'NEW' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  resolutionNote: string | null;
  cancelReason: 'duplicate' | 'working' | 'not_dorm' | 'other' | null;
  cancelNote: string | null;
}

const mapRow = (row: MaintenanceRow, user: SessionUser) => {
  const isOwn = row.reporterId === user.id;
  return {
    id: row.id,
    ticketCode: row.ticketCode,
    roomId: row.roomId,
    roomCode: row.roomCode,
    buildingCode: row.buildingCode,
    reportedBy: user.role === 'ADMIN' || isOwn ? row.reportedBy : null,
    isOwn,
    sharedWithRoom: row.sharedWithRoom === 1,
    category: row.category,
    equipment: row.equipment,
    description: row.description,
    priority: row.priority,
    status: row.status,
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    cancelledAt: row.cancelledAt,
    resolutionNote: row.resolutionNote,
    cancelReason: row.cancelReason,
    cancelNote: row.cancelNote,
  };
};

const SELECT_TICKETS = `
  SELECT
    m.id,
    coalesce(m.ticket_code, m.id) AS ticketCode,
    m.room_id AS roomId,
    r.room_code AS roomCode,
    b.code AS buildingCode,
    m.reporter_id AS reporterId,
    u.full_name AS reportedBy,
    m.shared_with_room AS sharedWithRoom,
    m.category,
    m.title AS equipment,
    m.description,
    m.priority,
    m.status,
    m.created_at AS createdAt,
    m.started_at AS startedAt,
    m.completed_at AS completedAt,
    m.cancelled_at AS cancelledAt,
    m.resolution_note AS resolutionNote,
    m.cancel_reason AS cancelReason,
    m.cancel_note AS cancelNote
  FROM maintenance_requests m
  JOIN rooms r ON r.id = m.room_id
  JOIN buildings b ON b.id = r.building_id
  JOIN users u ON u.id = m.reporter_id
`;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createMaintenanceService(db: D1Database) {
  async function nextTicketCode(): Promise<string> {
    const year = new Date().getUTCFullYear();
    const prefix = `BT-${year}-`;
    const row = await db
      .prepare('SELECT ticket_code AS code FROM maintenance_requests WHERE ticket_code LIKE ? ORDER BY ticket_code DESC LIMIT 1')
      .bind(`${prefix}%`)
      .first<{ code: string }>();
    const last = row?.code ? Number(row.code.slice(prefix.length)) || 0 : 0;
    return `${prefix}${String(last + 1).padStart(3, '0')}`;
  }

  function addNotice(userId: string, type: NotificationType, message: string, reference: string, note: string | null) {
    return db
      .prepare('INSERT INTO notifications(id,user_id,type,message,note,reference,created_at) VALUES(?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), userId, type, message, note, reference, new Date().toISOString());
  }

  async function findById(id: string) {
    return db
      .prepare(`${SELECT_TICKETS} WHERE m.id = ?`)
      .bind(id)
      .first<MaintenanceRow>();
  }

  return {
    async list(user: SessionUser) {
      if (user.role === 'ADMIN') {
        const { results } = await db
          .prepare(`${SELECT_TICKETS} ORDER BY m.created_at DESC, m.rowid DESC`)
          .all<MaintenanceRow>();
        return results.map((row) => mapRow(row, user));
      }

      // Students always see tickets they reported (even after leaving the room),
      // plus shared tickets ONLY for the room of their current ACTIVE stay.
      const { results } = await db
        .prepare(`${SELECT_TICKETS}
          WHERE m.reporter_id = ?
             OR (
               m.shared_with_room = 1
               AND EXISTS (
                 SELECT 1 FROM stays st
                 JOIN students s ON s.id = st.student_id
                 JOIN beds bd ON bd.id = st.bed_id
                 WHERE s.user_id = ? AND st.status = 'ACTIVE' AND bd.room_id = m.room_id
               )
             )
          ORDER BY m.created_at DESC, m.rowid DESC`)
        .bind(user.id, user.id)
        .all<MaintenanceRow>();
      return results.map((row) => mapRow(row, user));
    },

    async create(user: SessionUser, input: CreateMaintenanceInput) {
      let roomId: string | undefined;

      if (user.role === 'STUDENT') {
        const activeRoom = await db
          .prepare(`SELECT bd.room_id AS roomId
            FROM stays st
            JOIN students s ON s.id = st.student_id
            JOIN beds bd ON bd.id = st.bed_id
            WHERE s.user_id = ? AND st.status = 'ACTIVE'
            LIMIT 1`)
          .bind(user.id)
          .first<{ roomId: string }>();
        if (!activeRoom) throw new HttpError(400, 'NO_ACTIVE_STAY');
        roomId = activeRoom.roomId;
      } else {
        if (!input.roomId) throw new HttpError(400, 'INVALID_INPUT');
        const room = await db
          .prepare('SELECT id FROM rooms WHERE id = ?')
          .bind(input.roomId)
          .first<{ id: string }>();
        if (!room) throw new HttpError(404, 'ROOM_NOT_FOUND');
        roomId = room.id;
      }

      const id = crypto.randomUUID();
      const ticketCode = await nextTicketCode();
      const createdAt = todayIso();

      await db
        .prepare(`INSERT INTO maintenance_requests(
          id, ticket_code, room_id, reporter_id, shared_with_room, category,
          title, description, priority, status, created_at
        ) VALUES(?,?,?,?,?,?,?,?,?,'NEW',?)`)
        .bind(
          id,
          ticketCode,
          roomId,
          user.id,
          input.sharedWithRoom ? 1 : 0,
          input.category,
          input.equipment,
          input.description,
          input.priority,
          createdAt,
        )
        .run();

      const created = await findById(id);
      if (!created) throw new HttpError(500);
      return mapRow(created, user);
    },

    async start(id: string) {
      const existing = await findById(id);
      if (!existing) throw new HttpError(404);
      if (existing.status !== 'NEW') throw new HttpError(409, 'INVALID_STATUS');

      const now = todayIso();
      await db.batch([
        db
          .prepare("UPDATE maintenance_requests SET status='IN_PROGRESS', started_at=? WHERE id=? AND status='NEW'")
          .bind(now, id),
        addNotice(existing.reporterId, 'MAINTENANCE_STARTED', `${existing.ticketCode} • ${existing.roomCode}`, id, null),
      ]);
    },

    async complete(id: string, input: CompleteMaintenanceInput) {
      const existing = await findById(id);
      if (!existing) throw new HttpError(404);
      if (existing.status !== 'NEW' && existing.status !== 'IN_PROGRESS') {
        throw new HttpError(409, 'INVALID_STATUS');
      }

      const now = todayIso();
      await db.batch([
        db
          .prepare(`UPDATE maintenance_requests
            SET status='COMPLETED', resolution_note=?, completed_at=?
            WHERE id=? AND status IN ('NEW','IN_PROGRESS')`)
          .bind(input.resolutionNote, now, id),
        addNotice(
          existing.reporterId,
          'MAINTENANCE_COMPLETED',
          `${existing.ticketCode} • ${existing.roomCode}`,
          id,
          input.resolutionNote,
        ),
      ]);
    },

    async cancel(id: string, input: CancelMaintenanceInput) {
      const existing = await findById(id);
      if (!existing) throw new HttpError(404);
      if (existing.status !== 'NEW' && existing.status !== 'IN_PROGRESS') {
        throw new HttpError(409, 'INVALID_STATUS');
      }

      const now = todayIso();
      await db.batch([
        db
          .prepare(`UPDATE maintenance_requests
            SET status='CANCELLED', cancelled_at=?, cancel_reason=?, cancel_note=?
            WHERE id=? AND status IN ('NEW','IN_PROGRESS')`)
          .bind(now, input.reason, input.note, id),
        addNotice(
          existing.reporterId,
          'MAINTENANCE_CANCELLED',
          `${existing.ticketCode} • ${existing.roomCode}`,
          id,
          input.note,
        ),
      ]);
    },
  };
}

export type MaintenanceService = ReturnType<typeof createMaintenanceService>;
