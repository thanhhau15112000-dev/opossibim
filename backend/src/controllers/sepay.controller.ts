import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';

const transfer = z.object({
  id: z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/)]),
  accountNumber: z.string().min(1),
  transferType: z.enum(['in', 'out']),
  transferAmount: z.number().int().positive(),
  content: z.string(),
  code: z.string().nullish(),
});

/**
 * The invoice code a transfer names. Banks add their own text around it, so it is read out of the content, with
 * SePay's `code` as a fallback. The whole run of digits is taken, so a month's 1000th code is never read as its
 * 100th. Two different codes name none, and the transfer waits for review.
 */
function invoiceCodeIn(content: string, sepayCode?: string | null) {
  for (const text of [content, sepayCode ?? '']) {
    const codes = [...new Set(text.toUpperCase().match(/KTX\d+/g))];
    if (codes.length) return codes.length === 1 ? codes[0] : null;
  }
  return null;
}

export function sepayWebhook(db: D1Database, secret: string, account: string): RequestHandler {
  return async (req, res) => {
    const stamp = req.get('X-SePay-Timestamp') ?? '';
    const signature = req.get('X-SePay-Signature') ?? '';
    if (!Buffer.isBuffer(req.body) || !/^\d{10}$/.test(stamp) ||
        Math.abs(Math.floor(Date.now() / 1000) - Number(stamp)) > 300 ||
        !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
      return res.sendStatus(401);
    }
    const digest = createHmac('sha256', secret).update(stamp + '.').update(req.body).digest();
    if (!timingSafeEqual(digest, Buffer.from(signature.slice(7), 'hex'))) return res.sendStatus(401);

    let payload: unknown;
    try { payload = JSON.parse(req.body.toString('utf8')); }
    catch { return res.sendStatus(400); }
    const result = transfer.safeParse(payload);
    if (!result.success) return res.sendStatus(400);
    const tx = result.data;
    if (tx.transferType !== 'in' || tx.accountNumber !== account) return res.json({ success: true });

    // A fresh internal ID gates every subsequent write if SePay retries the same transfer.
    const id = randomUUID();
    const now = new Date().toISOString();
    const description = tx.content.trim();
    const code = invoiceCodeIn(description, tx.code);
    try {
      await db.batch([
        db.prepare(`INSERT INTO bank_transactions(id,sepay_id,received_at,account_number,description,amount,status)
          VALUES(?,?,?,?,?,?,'REVIEW') ON CONFLICT(sepay_id) DO NOTHING`)
          .bind(id, String(tx.id), now, account, description, tx.transferAmount),
        // Trace rows: written only for the transaction this request created, never on a retried ID.
        db.prepare(`INSERT INTO payment_events(id,invoice_id,transaction_id,type,note,created_at)
          SELECT ?, (SELECT i.id FROM invoices i WHERE i.invoice_code=?), t.id, 'BANK_RECEIVED', t.description, ?
          FROM bank_transactions t WHERE t.id=?`).bind(randomUUID(), code, now, id),
        db.prepare(`INSERT INTO payments(id,invoice_id,method,transaction_id,confirmed_at)
          SELECT ?,i.id,'BANK',t.id,? FROM invoices i JOIN bank_transactions t ON t.id=?
          WHERE i.invoice_code=? AND i.status='UNPAID' AND i.total_amount=t.amount`)
          .bind(randomUUID(), now, id, code),
        db.prepare(`UPDATE bank_transactions SET status='MATCHED'
          WHERE id=? AND EXISTS(SELECT 1 FROM payments WHERE transaction_id=?)`).bind(id, id),
        db.prepare(`INSERT INTO payment_events(id,invoice_id,transaction_id,type,created_at)
          SELECT ?, p.invoice_id, p.transaction_id, 'BANK_MATCHED', ? FROM payments p WHERE p.transaction_id=?`)
          .bind(randomUUID(), now, id),
        db.prepare(`INSERT INTO payment_events(id,invoice_id,transaction_id,type,note,created_at)
          SELECT ?, (SELECT i.id FROM invoices i WHERE i.invoice_code=?), t.id, 'BANK_REVIEW', ?, ?
          FROM bank_transactions t WHERE t.id=? AND t.status='REVIEW'`)
          .bind(randomUUID(), code, 'NO_MATCH', now, id),
        db.prepare(`INSERT INTO notifications(id,user_id,type,message,reference,created_at)
          SELECT ?,s.user_id,'PAYMENT',i.invoice_code,i.id,?
          FROM payments p JOIN invoices i ON i.id=p.invoice_id JOIN students s ON s.id=i.student_id
          WHERE p.transaction_id=?`).bind(randomUUID(), now, id),
      ]);
    } catch { return res.sendStatus(503); }
    return res.json({ success: true });
  };
}
