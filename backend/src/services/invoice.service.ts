import type { ClosePeriodInput, RateInput, StudentEventType } from '../models/invoice.model.js';
import { todayVn } from '../utils/dates.js';
import { constraintError, HttpError } from '../utils/httpError.js';

export interface Payee { bank: string; account: string }

/** Splits `total` đồng by weight: round down, then the leftover đồng go to the largest fractional parts. */
export function splitByWeight(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const parts = exact.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    parts[i] += 1;
    left -= 1;
  }
  return parts;
}

const DAY = 86_400_000;
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** A billing month as [first day, first day of the next month), the same half-open range as stays. */
export function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return { start: `${month}-01`, end: `${next}-01`, dueDate: `${next}-15` };
}

const invoiceListSql = `
  SELECT i.id, i.invoice_code AS invoiceCode, i.billing_month AS month, i.due_date AS dueDate,
    i.total_amount AS totalAmount, i.status, u.full_name AS studentName, st.student_code AS studentCode,
    (SELECT group_concat(DISTINCT r.room_code) FROM invoice_items it JOIN stays s ON s.id=it.stay_id
      JOIN beds b ON b.id=s.bed_id JOIN rooms r ON r.id=b.room_id WHERE it.invoice_id=i.id) AS roomCodes,
    p.method AS paidVia, p.confirmed_at AS paidAt,
    (SELECT max(e.created_at) FROM payment_events e WHERE e.invoice_id=i.id AND e.type='TRANSFER_CLAIMED') AS claimedAt
  FROM invoices i JOIN students st ON st.id=i.student_id JOIN users u ON u.id=st.user_id
  LEFT JOIN payments p ON p.invoice_id=i.id`;

// Notifies the invoice's student once the payment row of this request exists.
const paidNoticeSql = `
  INSERT INTO notifications(id,user_id,type,message,reference,created_at)
  SELECT ?, st.user_id, 'PAYMENT', i.invoice_code, i.id, ?
  FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN students st ON st.id=i.student_id WHERE p.id=?`;

interface RoomRow { roomId: string; roomCode: string; buildingCode: string; residents: number; electricOld: number | null; waterOld: number | null }
interface StayRow { stayId: string; studentId: string; studentCode: string; userId: string; roomId: string; checkIn: string; checkOut: string | null; monthlyPrice: number }
interface Rate { id: string; effectiveFrom: string; electricPrice: number; waterPrice: number }

export function createInvoiceService(db: D1Database, payee?: Payee) {
  async function write(statements: D1PreparedStatement[]) {
    try {
      return await db.batch(statements);
    } catch (error) {
      throw constraintError(error) ?? error;
    }
  }

  const rateFor = (day: string) => db.prepare(`
    SELECT id, effective_from AS effectiveFrom, electric_price AS electricPrice, water_price AS waterPrice
    FROM utility_rates WHERE effective_from<=? ORDER BY effective_from DESC LIMIT 1`).bind(day).first<Rate>();

  /** Rooms to read for the month: occupied during it, or already metered so empty-room usage is not lost. */
  async function periodRooms(start: string, end: string) {
    const { results } = await db.prepare(`
      SELECT r.id AS roomId, r.room_code AS roomCode, t.code AS buildingCode,
        (SELECT count(DISTINCT s.student_id) FROM stays s JOIN beds b ON b.id=s.bed_id
          WHERE b.room_id=r.id AND s.check_in<?2 AND coalesce(s.check_out,'9999-12-31')>?1) AS residents,
        (SELECT u.electric_new FROM utility_readings u WHERE u.room_id=r.id AND u.period_start<?1
          ORDER BY u.period_start DESC LIMIT 1) AS electricOld,
        (SELECT u.water_new FROM utility_readings u WHERE u.room_id=r.id AND u.period_start<?1
          ORDER BY u.period_start DESC LIMIT 1) AS waterOld
      FROM rooms r JOIN buildings t ON t.id=r.building_id
      WHERE EXISTS (SELECT 1 FROM stays s JOIN beds b ON b.id=s.bed_id
          WHERE b.room_id=r.id AND s.check_in<?2 AND coalesce(s.check_out,'9999-12-31')>?1)
        OR EXISTS (SELECT 1 FROM utility_readings u WHERE u.room_id=r.id AND u.period_start<?1)
      ORDER BY t.code, r.room_code`).bind(start, end).all<RoomRow>();
    return results;
  }

  async function isClosed(month: string, start: string) {
    const row = await db.prepare(`SELECT
        EXISTS(SELECT 1 FROM invoices WHERE billing_month=?) OR EXISTS(SELECT 1 FROM utility_readings WHERE period_start=?) AS closed`)
      .bind(month, start).first<{ closed: number }>();
    return Boolean(row?.closed);
  }

  /**
   * The only month that may be closed next, or null before the first close. Readings carry over from the latest
   * earlier month, so closing an older or a skipped-ahead month would bill the same usage twice.
   */
  async function nextToClose() {
    const row = await db.prepare('SELECT max(period_start) AS latest FROM utility_readings').first<{ latest: string | null }>();
    return row?.latest ? monthRange(row.latest.slice(0, 7)).end.slice(0, 7) : null;
  }

  function checkMonthEnded(month: string) {
    const { end } = monthRange(month);
    if (end > todayVn()) throw new HttpError(400, 'PERIOD_NOT_ENDED');
  }

  async function ownedInvoice(id: string, userId: string | null) {
    const row = await db.prepare(`SELECT i.id, i.status, i.invoice_code AS invoiceCode, i.total_amount AS totalAmount, st.user_id AS userId
      FROM invoices i JOIN students st ON st.id=i.student_id WHERE i.id=?`).bind(id)
      .first<{ id: string; status: string; invoiceCode: string; totalAmount: number; userId: string }>();
    if (!row || (userId && row.userId !== userId)) throw new HttpError(404);
    return row;
  }

  return {
    async rates() {
      const { results } = await db.prepare(`SELECT id, effective_from AS effectiveFrom, electric_price AS electricPrice,
        water_price AS waterPrice FROM utility_rates ORDER BY effective_from DESC`).all();
      return results;
    },

    async addRate(userId: string, input: RateInput) {
      const id = crypto.randomUUID();
      const exists = await db.prepare('SELECT 1 FROM utility_rates WHERE effective_from=?').bind(input.effectiveFrom).first();
      if (exists) throw new HttpError(409, 'RATE_EXISTS');
      await write([db.prepare(`INSERT INTO utility_rates(id,effective_from,electric_price,water_price,created_by_id)
        VALUES(?,?,?,?,?)`).bind(id, input.effectiveFrom, input.electricPrice, input.waterPrice, userId)]);
      return { id };
    },

    /** What the close screen needs: the rate, the rooms with their carried-over readings, and whether it is done. */
    async period(month: string) {
      const { start, end } = monthRange(month);
      const [rate, rooms, closed, nextMonth] = await Promise.all([
        rateFor(start), periodRooms(start, end), isClosed(month, start), nextToClose(),
      ]);
      return { month, ended: end <= todayVn(), closed, nextMonth, rate, rooms };
    },

    /**
     * Records every room's readings for the month and issues one invoice per student in a single write.
     * Utility cost is split by days stayed over the room's total; room fee is prorated by days in the month.
     */
    async closePeriod(userId: string, input: ClosePeriodInput) {
      const { month } = input;
      const { start, end, dueDate } = monthRange(month);
      checkMonthEnded(month);
      if (await isClosed(month, start)) throw new HttpError(409, 'PERIOD_CLOSED');
      const next = await nextToClose();
      if (next && month !== next) throw new HttpError(409, 'PERIOD_OUT_OF_ORDER');
      const rate = await rateFor(start);
      if (!rate) throw new HttpError(409, 'RATE_MISSING');

      const rooms = await periodRooms(start, end);
      const given = new Map(input.readings.map((r) => [r.roomId, r]));
      if (given.size !== input.readings.length || given.size !== rooms.length || rooms.some((r) => !given.has(r.roomId))) {
        throw new HttpError(400, 'READINGS_MISSING');
      }

      const { results: stays } = await db.prepare(`
        SELECT s.id AS stayId, s.student_id AS studentId, st.student_code AS studentCode, st.user_id AS userId,
          b.room_id AS roomId, s.check_in AS checkIn, s.check_out AS checkOut, s.monthly_price AS monthlyPrice
        FROM stays s JOIN students st ON st.id=s.student_id JOIN beds b ON b.id=s.bed_id
        WHERE s.check_in<?2 AND coalesce(s.check_out,'9999-12-31')>?1
        ORDER BY st.student_code, s.check_in`).bind(start, end).all<StayRow>();

      const monthDays = days(start, end);
      const now = new Date().toISOString();
      const statements: D1PreparedStatement[] = [];
      type Item = { stayId: string; readingId: string | null; kind: string; from: string; to: string; days: number; total: number; amount: number };
      const itemsByStudent = new Map<string, { userId: string; code: string; items: Item[] }>();
      const unbilled: { roomCode: string; amount: number }[] = [];

      for (const room of rooms) {
        const reading = given.get(room.roomId)!;
        const electricOld = room.electricOld ?? reading.electricOld;
        const waterOld = room.waterOld ?? reading.waterOld;
        if (electricOld === undefined || waterOld === undefined) throw new HttpError(400, 'READINGS_MISSING');
        if (reading.electricNew < electricOld || reading.waterNew < waterOld) throw new HttpError(400, 'READING_LOWER');

        const readingId = crypto.randomUUID();
        statements.push(db.prepare(`INSERT INTO utility_readings(id,room_id,rate_id,recorded_by_id,period_start,period_end,
          electric_old,electric_new,water_old,water_new) VALUES(?,?,?,?,?,?,?,?,?,?)`)
          .bind(readingId, room.roomId, rate.id, userId, start, end, electricOld, reading.electricNew, waterOld, reading.waterNew));

        const electric = Math.round((reading.electricNew - electricOld) * rate.electricPrice);
        const water = Math.round((reading.waterNew - waterOld) * rate.waterPrice);
        const inRoom = stays.filter((s) => s.roomId === room.roomId).map((s) => {
          const from = s.checkIn > start ? s.checkIn : start;
          const to = s.checkOut && s.checkOut < end ? s.checkOut : end;
          return { ...s, from, to, days: days(from, to) };
        }).filter((s) => s.days > 0);
        if (!inRoom.length) {
          if (electric + water > 0) unbilled.push({ roomCode: room.roomCode, amount: electric + water });
          continue;
        }

        const weights = inRoom.map((s) => s.days);
        const totalDays = weights.reduce((a, b) => a + b, 0);
        const electricShares = splitByWeight(electric, weights);
        const waterShares = splitByWeight(water, weights);
        inRoom.forEach((s, i) => {
          const entry = itemsByStudent.get(s.studentId) ?? { userId: s.userId, code: s.studentCode, items: [] };
          const base = { stayId: s.stayId, from: s.from, to: s.to, days: s.days };
          entry.items.push(
            { ...base, readingId: null, kind: 'ROOM', total: monthDays, amount: Math.round((s.monthlyPrice * s.days) / monthDays) },
            { ...base, readingId, kind: 'ELECTRICITY', total: totalDays, amount: electricShares[i] },
            { ...base, readingId, kind: 'WATER', total: totalDays, amount: waterShares[i] },
          );
          itemsByStudent.set(s.studentId, entry);
        });
      }

      const students = [...itemsByStudent.entries()].sort((a, b) => a[1].code.localeCompare(b[1].code));
      students.forEach(([studentId, { userId: ownerId, items }], index) => {
        const invoiceId = crypto.randomUUID();
        const code = `KTX${month.replace('-', '')}${String(index + 1).padStart(3, '0')}`;
        const total = items.reduce((sum, item) => sum + item.amount, 0);
        statements.push(
          db.prepare(`INSERT INTO invoices(id,student_id,invoice_code,billing_month,due_date,total_amount,status)
            VALUES(?,?,?,?,?,?,'UNPAID')`).bind(invoiceId, studentId, code, month, dueDate, total),
          ...items.map((item) => db.prepare(`INSERT INTO invoice_items(id,invoice_id,stay_id,reading_id,kind,period_start,
            period_end,resident_days,total_resident_days,amount) VALUES(?,?,?,?,?,?,?,?,?,?)`)
            .bind(crypto.randomUUID(), invoiceId, item.stayId, item.readingId, item.kind, item.from, item.to, item.days, item.total, item.amount)),
          db.prepare(`INSERT INTO payment_events(id,invoice_id,actor_id,type,created_at) VALUES(?,?,?,'ISSUED',?)`)
            .bind(crypto.randomUUID(), invoiceId, userId, now),
          db.prepare(`INSERT INTO notifications(id,user_id,type,message,reference,created_at) VALUES(?,?,'INVOICE_ISSUED',?,?,?)`)
            .bind(crypto.randomUUID(), ownerId, code, invoiceId, now),
        );
      });

      try {
        if (statements.length) await db.batch(statements);
      } catch (error) {
        // Another close of the same month won the race: the unique reading or invoice rejected this one.
        if (String(error).includes('UNIQUE constraint failed')) throw new HttpError(409, 'PERIOD_CLOSED');
        throw error;
      }
      return { month, invoices: students.length, rooms: rooms.length, unbilled };
    },

    /** What the office still has to collect or reconcile, and the last six billed months. */
    async summary(today = todayVn()) {
      // COUNT/SUM over the whole set sit on each of the rows shown, so a list and its totals share one query.
      type Totalled = Record<string, unknown> & { count: number; total: number };
      const top = ({ results }: { results: Totalled[] }) => ({
        count: results[0]?.count ?? 0,
        amount: results[0]?.total ?? 0,
        items: results.map(({ count: _count, total: _total, ...item }) => item),
      });
      const invoiceRows = `SELECT i.id, i.invoice_code AS invoiceCode, i.billing_month AS month, i.due_date AS dueDate,
            i.total_amount AS totalAmount, u.full_name AS studentName,
            (SELECT max(e.created_at) FROM payment_events e WHERE e.invoice_id=i.id AND e.type='TRANSFER_CLAIMED') AS claimedAt,
            COUNT(*) OVER() AS count, SUM(i.total_amount) OVER() AS total
          FROM invoices i JOIN students st ON st.id=i.student_id JOIN users u ON u.id=st.user_id
          WHERE i.status='UNPAID'`;
      const [review, overdue, claimed, months] = await Promise.all([
        db.prepare(`SELECT id, description, amount, received_at AS receivedAt, COUNT(*) OVER() AS count, SUM(amount) OVER() AS total
          FROM bank_transactions WHERE status='REVIEW' ORDER BY received_at DESC LIMIT 3`).all<Totalled>(),
        db.prepare(`${invoiceRows} AND i.due_date<? ORDER BY i.due_date, i.invoice_code LIMIT 3`).bind(today).all<Totalled>(),
        db.prepare(`${invoiceRows} AND claimedAt IS NOT NULL ORDER BY claimedAt, i.invoice_code LIMIT 3`).all<Totalled>(),
        db.prepare(`SELECT billing_month AS month,
            SUM(CASE WHEN status='PAID' THEN total_amount ELSE 0 END) AS collected,
            SUM(CASE WHEN status='UNPAID' THEN total_amount ELSE 0 END) AS outstanding
          FROM invoices GROUP BY billing_month ORDER BY billing_month DESC LIMIT 6`).all(),
      ]);
      return {
        review: top(review), overdue: top(overdue), claimed: top(claimed),
        months: months.results.reverse(),
      };
    },

    /** ADMIN sees a month; a student sees all of their own invoices. */
    async list(ownerUserId: string | null, month: string | null) {
      const query = ownerUserId
        ? db.prepare(invoiceListSql + ' WHERE st.user_id=? ORDER BY i.billing_month DESC').bind(ownerUserId)
        : month
          ? db.prepare(invoiceListSql + ' WHERE i.billing_month=? ORDER BY i.invoice_code').bind(month)
          : db.prepare(invoiceListSql + ' ORDER BY i.billing_month DESC, i.invoice_code LIMIT 500');
      return (await query.all()).results;
    },

    /** Lines, payment trace and, for the owner of an unpaid invoice, where to transfer the money. */
    async detail(id: string, ownerUserId: string | null) {
      await ownedInvoice(id, ownerUserId);
      const invoice = await db.prepare(invoiceListSql + ' WHERE i.id=?').bind(id).first<{ status: string; invoiceCode: string; totalAmount: number }>();
      const [{ results: items }, { results: events }] = await Promise.all([
        db.prepare(`SELECT it.kind, it.period_start AS periodStart, it.period_end AS periodEnd, it.resident_days AS residentDays,
            it.total_resident_days AS totalResidentDays, it.amount, it.note, r.room_code AS roomCode,
            CASE it.kind WHEN 'ELECTRICITY' THEN u.electric_old WHEN 'WATER' THEN u.water_old END AS readingOld,
            CASE it.kind WHEN 'ELECTRICITY' THEN u.electric_new WHEN 'WATER' THEN u.water_new END AS readingNew
          FROM invoice_items it JOIN stays s ON s.id=it.stay_id JOIN beds b ON b.id=s.bed_id JOIN rooms r ON r.id=b.room_id
          LEFT JOIN utility_readings u ON u.id=it.reading_id
          WHERE it.invoice_id=? ORDER BY r.room_code, it.period_start,
            CASE it.kind WHEN 'ROOM' THEN 0 WHEN 'ELECTRICITY' THEN 1 WHEN 'WATER' THEN 2 ELSE 3 END`).bind(id).all(),
        db.prepare(`SELECT e.id, e.type, e.note, e.created_at AS createdAt, a.full_name AS actorName, a.role AS actorRole,
            t.amount AS transactionAmount, t.description AS transactionDescription
          FROM payment_events e LEFT JOIN users a ON a.id=e.actor_id LEFT JOIN bank_transactions t ON t.id=e.transaction_id
          WHERE e.invoice_id=? ORDER BY e.created_at, e.rowid`).bind(id).all(),
      ]);
      const payTo = ownerUserId && invoice?.status === 'UNPAID' && payee
        ? { ...payee, amount: invoice.totalAmount, content: invoice.invoiceCode }
        : null;
      return { ...invoice, items, events, payTo };
    },

    /** The student's own steps (QR opened or closed, "I have transferred"). None of them marks the invoice paid. */
    async recordStudentEvent(id: string, userId: string, type: StudentEventType) {
      const invoice = await ownedInvoice(id, userId);
      if (invoice.status !== 'UNPAID') throw new HttpError(409, 'ALREADY_PAID');
      await db.prepare(`INSERT INTO payment_events(id,invoice_id,actor_id,type,created_at) VALUES(?,?,?,?,?)`)
        .bind(crypto.randomUUID(), id, userId, type, new Date().toISOString()).run();
    },

    /** Cash at the office settles the whole unpaid invoice, recorded with the person who took it. */
    async recordCash(id: string, userId: string) {
      await ownedInvoice(id, null);
      const paymentId = crypto.randomUUID();
      const now = new Date().toISOString();
      const [insert] = await write([
        db.prepare(`INSERT INTO payments(id,invoice_id,method,recorded_by_id,confirmed_at)
          SELECT ?, id, 'CASH', ?, ? FROM invoices WHERE id=? AND status='UNPAID'`).bind(paymentId, userId, now, id),
        db.prepare(`INSERT INTO payment_events(id,invoice_id,actor_id,type,created_at)
          SELECT ?, invoice_id, ?, 'CASH_RECORDED', ? FROM payments WHERE id=?`).bind(crypto.randomUUID(), userId, now, paymentId),
        db.prepare(paidNoticeSql).bind(crypto.randomUUID(), now, paymentId),
      ]);
      if (!insert.meta.changes) throw new HttpError(409, 'ALREADY_PAID');
    },

    async transactions(status: string) {
      const { results } = await db.prepare(`
        SELECT t.id, t.sepay_id AS sepayId, t.received_at AS receivedAt, t.description, t.amount, t.status,
          t.review_note AS reviewNote, t.reviewed_at AS reviewedAt, ru.full_name AS reviewedBy, i.invoice_code AS invoiceCode,
          (SELECT c.invoice_code FROM invoices c WHERE c.status='UNPAID'
            AND instr(upper(replace(replace(t.description,'-',''),' ','')), c.invoice_code)>0 LIMIT 1) AS suggestedCode,
          (SELECT c.total_amount FROM invoices c WHERE c.status='UNPAID'
            AND instr(upper(replace(replace(t.description,'-',''),' ','')), c.invoice_code)>0 LIMIT 1) AS suggestedAmount
        FROM bank_transactions t LEFT JOIN users ru ON ru.id=t.reviewed_by_id
        LEFT JOIN payments p ON p.transaction_id=t.id LEFT JOIN invoices i ON i.id=p.invoice_id
        WHERE t.status=? ORDER BY t.received_at DESC LIMIT 200`).bind(status).all();
      return results;
    },

    /** Matches a held transfer to an unpaid invoice of the same amount, by the same rule as the webhook. */
    async matchTransaction(transactionId: string, userId: string, invoiceCode: string, note: string) {
      const paymentId = crypto.randomUUID();
      const now = new Date().toISOString();
      const [insert] = await write([
        db.prepare(`INSERT INTO payments(id,invoice_id,method,transaction_id,confirmed_at)
          SELECT ?, i.id, 'BANK', t.id, ? FROM invoices i, bank_transactions t
          WHERE i.invoice_code=? AND i.status='UNPAID' AND t.id=? AND t.status='REVIEW' AND t.amount=i.total_amount
            AND NOT EXISTS (SELECT 1 FROM payments x WHERE x.transaction_id=t.id)`)
          .bind(paymentId, now, invoiceCode, transactionId),
        db.prepare(`UPDATE bank_transactions SET status='MATCHED', reviewed_by_id=?, reviewed_at=?, review_note=?
          WHERE id=? AND EXISTS (SELECT 1 FROM payments WHERE id=?)`).bind(userId, now, note, transactionId, paymentId),
        db.prepare(`INSERT INTO payment_events(id,invoice_id,transaction_id,actor_id,type,note,created_at)
          SELECT ?, invoice_id, transaction_id, ?, 'MANUAL_MATCHED', ?, ? FROM payments WHERE id=?`)
          .bind(crypto.randomUUID(), userId, note, now, paymentId),
        db.prepare(paidNoticeSql).bind(crypto.randomUUID(), now, paymentId),
      ]);
      if (insert.meta.changes) return;
      const [transaction, invoice] = await Promise.all([
        db.prepare('SELECT status, amount FROM bank_transactions WHERE id=?').bind(transactionId).first<{ status: string; amount: number }>(),
        db.prepare('SELECT status, total_amount AS totalAmount FROM invoices WHERE invoice_code=?').bind(invoiceCode)
          .first<{ status: string; totalAmount: number }>(),
      ]);
      if (!transaction || !invoice) throw new HttpError(404);
      if (transaction.status !== 'REVIEW') throw new HttpError(409, 'TRANSACTION_CLOSED');
      if (invoice.status !== 'UNPAID') throw new HttpError(409, 'ALREADY_PAID');
      throw new HttpError(409, 'AMOUNT_MISMATCH');
    },

    /** Closes a held transfer that pays no invoice (overpayment, wrong account), with the reason. */
    async closeTransaction(transactionId: string, userId: string, note: string) {
      const now = new Date().toISOString();
      const [update] = await write([
        db.prepare(`UPDATE bank_transactions SET status='CLOSED', reviewed_by_id=?, reviewed_at=?, review_note=?
          WHERE id=? AND status='REVIEW'`).bind(userId, now, note, transactionId),
        db.prepare(`INSERT INTO payment_events(id,transaction_id,actor_id,type,note,created_at)
          SELECT ?, id, ?, 'REVIEW_CLOSED', ?, ? FROM bank_transactions WHERE id=? AND status='CLOSED' AND reviewed_at=?`)
          .bind(crypto.randomUUID(), userId, note, now, transactionId, now),
      ]);
      if (update.meta.changes) return;
      const exists = await db.prepare('SELECT 1 FROM bank_transactions WHERE id=?').bind(transactionId).first();
      throw exists ? new HttpError(409, 'TRANSACTION_CLOSED') : new HttpError(404);
    },

    /** Trace of one transfer, including events written before it was tied to an invoice. */
    async transactionEvents(transactionId: string) {
      const { results } = await db.prepare(`SELECT e.id, e.type, e.note, e.created_at AS createdAt, a.full_name AS actorName,
          i.invoice_code AS invoiceCode
        FROM payment_events e LEFT JOIN users a ON a.id=e.actor_id LEFT JOIN invoices i ON i.id=e.invoice_id
        WHERE e.transaction_id=? ORDER BY e.created_at, e.rowid`).bind(transactionId).all();
      return results;
    },
  };
}

export type InvoiceService = ReturnType<typeof createInvoiceService>;
