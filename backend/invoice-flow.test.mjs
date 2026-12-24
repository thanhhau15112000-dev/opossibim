import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { splitByWeight } from './dist/services/invoice.service.js';
import { createTestDb, startApp } from './test-support.mjs';

// 0. The split gives every đồng to someone: largest fractional parts take the remainder.
assert.deepEqual(splitByWeight(100, [1, 1, 1]), [34, 33, 33]);
assert.deepEqual(splitByWeight(175000, [31, 20]), [106373, 68627]);
assert.deepEqual(splitByWeight(999, [7]), [999]);
assert.deepEqual(splitByWeight(500, [0, 0]), [0, 0]);
console.log('00. Split by days: remainder by largest fraction, one person, no days: PASS');

const { db, d1 } = createTestDb();
const sepay = { secret: 'test-only', account: '0000000001' };
const { call, login, baseUrl, fetch: rawFetch, close } = await startApp(d1, { sepay, payee: { bank: 'TestBank', account: sepay.account } });
const json = async (res, status) => {
  assert.equal(res.status, status, `expected ${status}, got ${res.status}`);
  return (res.headers.get('content-type') ?? '').includes('json') ? res.json() : null;
};
const one = (sql, ...args) => db.prepare(sql).get(...args);
let sepayId = 100;
async function transfer(content, amount) {
  sepayId += 1;
  const body = JSON.stringify({ id: sepayId, accountNumber: sepay.account, transferType: 'in', content, code: null, transferAmount: amount });
  const stamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', sepay.secret).update(`${stamp}.${body}`).digest('hex');
  const res = await rawFetch(`${baseUrl}/api/webhooks/sepay`, {
    method: 'POST', body,
    headers: { 'Content-Type': 'application/json', 'X-SePay-Timestamp': stamp, 'X-SePay-Signature': `sha256=${signature}` },
  });
  assert.equal(res.status, 200);
  return one('SELECT id FROM bank_transactions WHERE sepay_id=?', String(sepayId)).id;
}
const eventsOf = (invoiceId) => db.prepare('SELECT type FROM payment_events WHERE invoice_id=? ORDER BY created_at, rowid')
  .all(invoiceId).map((e) => e.type);

try {
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-adm','admin@itc.edu.vn','Admin','ADMIN')").run();
  const admin = await login('s-adm', 'admin@itc.edu.vn');
  const minh = await login('s-minh', 'minh@itc.edu.vn');
  const nam = await login('s-nam', 'nam@itc.edu.vn');
  const lan = await login('s-lan', 'lan@itc.edu.vn');
  const userId = (email) => one('SELECT id FROM users WHERE email=?', email).id;
  // October 2025 (31 days): Minh all month, Nam from the 12th (20 days) in A-101; Lan in B-201 for 15 days.
  const stay = (key, email, code, gender, building, bed, checkIn, checkOut, price) => {
    db.prepare('INSERT INTO students(id,user_id,student_code,gender) VALUES(?,?,?,?)').run(`st-${key}`, userId(email), code, gender);
    db.prepare(`INSERT INTO registrations(id,student_id,building_id,desired_room_type,semester,status)
      VALUES(?,?,?,'STANDARD_4','2025-2026 HK1','APPROVED')`).run(`rg-${key}`, `st-${key}`, building);
    db.prepare(`INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,check_out,monthly_price,status)
      VALUES(?,?,?,?,?,?,?,?)`).run(`sy-${key}`, `rg-${key}`, `st-${key}`, bed, checkIn, checkOut, price, checkOut ? 'COMPLETED' : 'ACTIVE');
  };
  stay('minh', 'minh@itc.edu.vn', 'SV001', 'MALE', 'demo-a', 'demo-a101-1', '2025-09-01', null, 800000);
  stay('nam', 'nam@itc.edu.vn', 'SV002', 'MALE', 'demo-a', 'demo-a101-2', '2025-10-12', null, 800000);
  stay('lan', 'lan@itc.edu.vn', 'SV003', 'FEMALE', 'demo-b', 'demo-b201-1', '2025-10-01', '2025-10-16', 1100000);

  // 1. Period: rooms with carried readings; closing needs a rate and every room's readings.
  await json(await call('/api/invoices/period?month=2025-10', { cookie: minh }), 403);
  await json(await call('/api/invoices/period?month=2025-13', { cookie: admin }), 400);
  const { data: period } = await json(await call('/api/invoices/period?month=2025-10', { cookie: admin }), 200);
  assert.deepEqual(period.rooms.map((r) => [r.roomCode, r.residents, r.electricOld]), [['A-101', 2, null], ['B-201', 1, null]]);
  assert.equal(period.closed, false);
  assert.equal(period.nextMonth, null, 'any month may be the first one closed');
  const readings = [
    { roomId: 'demo-a101', electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 13 },
    { roomId: 'demo-b201', electricOld: 200, electricNew: 230, waterOld: 40, waterNew: 42 },
  ];
  const closeOct = (body) => call('/api/invoices/period', { method: 'POST', cookie: admin, body: { month: '2025-10', readings, ...body } });
  assert.equal((await json(await closeOct(), 409)).code, 'RATE_MISSING');
  const rate = { effectiveFrom: '2025-01-01', electricPrice: 3500, waterPrice: 15000 };
  await json(await call('/api/utility-rates', { method: 'POST', cookie: minh, body: rate }), 403);
  await json(await call('/api/utility-rates', { method: 'POST', cookie: admin, body: rate }), 201);
  assert.equal((await json(await call('/api/utility-rates', { method: 'POST', cookie: admin, body: rate }), 409)).code, 'RATE_EXISTS');
  assert.equal((await json(await closeOct({ readings: readings.slice(0, 1) }), 400)).code, 'READINGS_MISSING');
  assert.equal((await json(await closeOct({ readings: [{ ...readings[0], electricOld: undefined }, readings[1]] }), 400)).code, 'READINGS_MISSING');
  assert.equal((await json(await closeOct({ readings: [{ ...readings[0], electricNew: 99 }, readings[1]] }), 400)).code, 'READING_LOWER');
  const future = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 7);
  assert.equal((await json(await call('/api/invoices/period', { method: 'POST', cookie: admin, body: { month: future, readings } }), 400)).code, 'PERIOD_NOT_ENDED');
  assert.equal(one('SELECT count(*) n FROM utility_readings').n, 0, 'rejected closes write nothing');
  console.log('01. Period close checks rate, every room, first readings, lower readings and ended month: PASS');

  // 2. Close: one invoice per student, utilities split by days, room fee prorated by days.
  const { data: closed } = await json(await closeOct(), 201);
  assert.deepEqual([closed.invoices, closed.unbilled], [3, []]);
  assert.equal((await json(await closeOct(), 409)).code, 'PERIOD_CLOSED');
  const all = (await json(await call('/api/invoices?month=2025-10', { cookie: admin }), 200)).data;
  assert.deepEqual(all.map((i) => [i.invoiceCode, i.studentCode, i.roomCodes, i.totalAmount, i.status]), [
    ['KTX202510001', 'SV001', 'A-101', 800000 + 106373 + 27353, 'UNPAID'],
    ['KTX202510002', 'SV002', 'A-101', 516129 + 68627 + 17647, 'UNPAID'],
    ['KTX202510003', 'SV003', 'B-201', 532258 + 105000 + 30000, 'UNPAID'],
  ]);
  const [minhInv, namInv, lanInv] = all;
  const roomUse = db.prepare(`SELECT sum(amount) n FROM invoice_items WHERE kind IN ('ELECTRICITY','WATER')
    AND reading_id=(SELECT id FROM utility_readings WHERE room_id='demo-a101')`).get().n;
  assert.equal(roomUse, 50 * 3500 + 3 * 15000, 'shares add up to the room cost');
  console.log('02. Close issues KTX202510001-003, shares sum to the room cost, second close refused: PASS');

  // 3. Scope: a student sees only their invoices; the owner gets transfer details, the admin does not.
  const own = (await json(await call('/api/invoices', { cookie: minh }), 200)).data;
  assert.deepEqual(own.map((i) => i.invoiceCode), ['KTX202510001']);
  await json(await call(`/api/invoices/${namInv.id}`, { cookie: minh }), 404);
  const { data: detail } = await json(await call(`/api/invoices/${minhInv.id}`, { cookie: minh }), 200);
  assert.deepEqual(detail.items.map((i) => [i.kind, i.residentDays, i.totalResidentDays, i.amount]), [
    ['ROOM', 31, 31, 800000], ['ELECTRICITY', 31, 51, 106373], ['WATER', 31, 51, 27353],
  ]);
  assert.deepEqual([detail.items[1].readingOld, detail.items[1].readingNew], [100, 150]);
  assert.deepEqual(detail.payTo, { bank: 'TestBank', account: '0000000001', amount: minhInv.totalAmount, content: 'KTX202510001' });
  assert.equal((await json(await call(`/api/invoices/${minhInv.id}`, { cookie: admin }), 200)).data.payTo, null);
  const notice = (await json(await call('/api/notifications', { cookie: minh }), 200)).data;
  assert.deepEqual(notice.map((n) => [n.type, n.message]), [['INVOICE_ISSUED', 'KTX202510001']]);
  console.log('03. Student scope, line detail, transfer details for the owner only, issue notice: PASS');

  // 4. Student trace: opening the QR and "I have transferred" are logged and never settle the invoice.
  const event = (cookie, id, type) => call(`/api/invoices/${id}/events`, { method: 'POST', cookie, body: { type } });
  await json(await event(minh, minhInv.id, 'QR_OPENED'), 204);
  await json(await event(minh, minhInv.id, 'TRANSFER_CLAIMED'), 204);
  await json(await event(minh, minhInv.id, 'BANK_MATCHED'), 400);
  await json(await event(admin, minhInv.id, 'QR_OPENED'), 403);
  await json(await event(nam, minhInv.id, 'QR_OPENED'), 404);
  assert.equal(one('SELECT status FROM invoices WHERE id=?', minhInv.id).status, 'UNPAID');
  assert.ok((await json(await call('/api/invoices?month=2025-10', { cookie: admin }), 200)).data[0].claimedAt);
  console.log('04. QR and transfer claims are logged for the owner only and leave the invoice unpaid: PASS');

  // 5. Webhook: exact code and amount settles the invoice by itself and leaves a trace.
  await transfer('KTX202510001', minhInv.totalAmount);
  assert.equal(one('SELECT status FROM invoices WHERE id=?', minhInv.id).status, 'PAID');
  assert.deepEqual(eventsOf(minhInv.id), ['ISSUED', 'QR_OPENED', 'TRANSFER_CLAIMED', 'BANK_RECEIVED', 'BANK_MATCHED']);
  await json(await event(minh, minhInv.id, 'QR_OPENED'), 409);
  assert.equal((await json(await call(`/api/invoices/${minhInv.id}`, { cookie: minh }), 200)).data.payTo, null);
  console.log('05. Webhook match marks paid, logs received and matched, closes the QR: PASS');

  // 6. Reconciliation: a transfer with extra words waits for review, then a manual match settles it.
  // A code written with dashes is not read as a code; the admin gets it as a suggestion instead.
  const noisy = await transfer('CK tien phong KTX-202510-002', namInv.totalAmount);
  assert.equal(one('SELECT status FROM invoices WHERE id=?', namInv.id).status, 'UNPAID');
  const review = (await json(await call('/api/bank-transactions?status=REVIEW', { cookie: admin }), 200)).data;
  assert.deepEqual(review.map((t) => [t.id, t.suggestedCode]), [[noisy, 'KTX202510002']]);
  await json(await call('/api/bank-transactions?status=REVIEW', { cookie: nam }), 403);
  const match = (id, body) => call(`/api/bank-transactions/${id}/match`, { method: 'POST', cookie: admin, body });
  await json(await match(noisy, { invoiceCode: 'KTX202510002', note: '' }), 400);
  assert.equal((await json(await match(noisy, { invoiceCode: 'KTX202510003', note: 'Thử ghép sai' }), 409)).code, 'AMOUNT_MISMATCH');
  await json(await match(noisy, { invoiceCode: 'ktx202510002', note: 'Nội dung có thêm chữ' }), 204);
  assert.equal(one('SELECT status FROM invoices WHERE id=?', namInv.id).status, 'PAID');
  assert.equal((await json(await match(noisy, { invoiceCode: 'KTX202510002', note: 'Lần hai' }), 409)).code, 'TRANSACTION_CLOSED');
  assert.deepEqual(eventsOf(namInv.id), ['ISSUED', 'MANUAL_MATCHED']);
  const noisyTrace = (await json(await call(`/api/bank-transactions/${noisy}/events`, { cookie: admin }), 200)).data;
  assert.deepEqual(noisyTrace.map((e) => [e.type, e.invoiceCode]), [
    ['BANK_RECEIVED', null], ['BANK_REVIEW', null], ['MANUAL_MATCHED', 'KTX202510002'],
  ]);
  const matched = (await json(await call('/api/bank-transactions?status=MATCHED', { cookie: admin }), 200)).data;
  assert.equal(matched.find((t) => t.id === noisy).reviewNote, 'Nội dung có thêm chữ');
  console.log('06. Held transfer: suggested code, wrong amount refused, manual match with note, traced: PASS');

  // 7. Overpayment stays held, is closed with a reason; cash settles the invoice once.
  const over = await transfer('KTX202510003', lanInv.totalAmount + 1000);
  assert.deepEqual(eventsOf(lanInv.id), ['ISSUED', 'BANK_RECEIVED', 'BANK_REVIEW']);
  const closeReview = (body) => call(`/api/bank-transactions/${over}/close`, { method: 'POST', cookie: admin, body });
  await json(await closeReview({ note: 'x' }), 400);
  await json(await closeReview({ note: 'Chuyển thừa, đã hoàn tiền tại văn phòng' }), 204);
  assert.equal((await json(await closeReview({ note: 'Lần hai' }), 409)).code, 'TRANSACTION_CLOSED');
  const cash = (cookie) => call(`/api/invoices/${lanInv.id}/cash-payment`, { method: 'POST', cookie, body: {} });
  await json(await cash(lan), 403);
  await json(await cash(admin), 204);
  assert.equal((await json(await cash(admin), 409)).code, 'ALREADY_PAID');
  assert.deepEqual(eventsOf(lanInv.id), ['ISSUED', 'BANK_RECEIVED', 'BANK_REVIEW', 'CASH_RECORDED']);
  assert.equal(one("SELECT count(*) n FROM payment_events WHERE type='REVIEW_CLOSED' AND transaction_id=?", over).n, 1);
  const lanNotes = (await json(await call('/api/notifications', { cookie: lan }), 200)).data.map((n) => n.type);
  assert.deepEqual(lanNotes.sort(), ['INVOICE_ISSUED', 'PAYMENT']);
  assert.throws(() => db.prepare("UPDATE payment_events SET note='x'").run(), /APPEND_ONLY/);
  assert.throws(() => db.prepare('DELETE FROM payment_events').run(), /APPEND_ONLY/);
  console.log('07. Overpayment closed with reason, cash once, trace is append-only: PASS');

  // 8. Next month carries readings; an empty metered room is flagged instead of billed.
  const { data: nov } = await json(await call('/api/invoices/period?month=2025-11', { cookie: admin }), 200);
  assert.deepEqual(nov.rooms.map((r) => [r.roomCode, r.residents, r.electricOld, r.waterOld]), [['A-101', 2, 150, 13], ['B-201', 0, 230, 42]]);
  const { data: closedNov } = await json(await call('/api/invoices/period', { method: 'POST', cookie: admin, body: { month: '2025-11', readings: [
    { roomId: 'demo-a101', electricOld: 0, electricNew: 190, waterOld: 0, waterNew: 16 },
    { roomId: 'demo-b201', electricNew: 235, waterNew: 42 },
  ] } }), 201);
  assert.deepEqual([closedNov.invoices, closedNov.unbilled], [2, [{ roomCode: 'B-201', amount: 5 * 3500 }]]);
  assert.equal(one("SELECT electric_old n FROM utility_readings WHERE room_id='demo-a101' AND period_start='2025-11-01'").n, 150,
    'a carried reading ignores the old value sent by the client');
  console.log('08. Readings carry over, client old value ignored, empty room usage flagged: PASS');

  // 9. Months close in order, so no usage is billed twice: earlier or skipped-ahead months are refused.
  const readingCount = () => one('SELECT count(*) n FROM utility_readings').n;
  const before = readingCount();
  for (const month of ['2025-09', '2026-01']) {
    const res = await call('/api/invoices/period', { method: 'POST', cookie: admin, body: { month, readings } });
    assert.equal((await json(res, 409)).code, 'PERIOD_OUT_OF_ORDER');
  }
  assert.equal(readingCount(), before, 'a refused month writes nothing');
  assert.equal((await json(await call('/api/invoices/period?month=2025-09', { cookie: admin }), 200)).data.nextMonth, '2025-12');
  console.log('09. Only the month after the latest closed one can be closed: PASS');

  // 10. Dashboard summary: admin only, totals match the tables, months oldest first.
  await json(await call('/api/dashboard/summary', { cookie: minh }), 403);
  const { data: summary } = await json(await call('/api/dashboard/summary', { cookie: admin }), 200);
  const unpaid = one("SELECT COUNT(*) AS count, COALESCE(SUM(total_amount),0) AS amount FROM invoices WHERE status='UNPAID'");
  assert.equal(summary.overdue.count, unpaid.count, 'every billed month here is long past its due date');
  assert.equal(summary.overdue.items.length, Math.min(3, unpaid.count));
  assert.ok(!('total' in (summary.overdue.items[0] ?? {})));
  assert.equal(summary.claimed.count, one(`SELECT COUNT(DISTINCT i.id) AS n FROM invoices i
    JOIN payment_events e ON e.invoice_id=i.id WHERE i.status='UNPAID' AND e.type='TRANSFER_CLAIMED'`).n);
  assert.ok(summary.claimed.items.every((i) => i.claimedAt && i.month));
  assert.equal(summary.review.count, one("SELECT COUNT(*) AS n FROM bank_transactions WHERE status='REVIEW'").n);
  assert.deepEqual(summary.months.map((m) => m.month), [...summary.months.map((m) => m.month)].sort());
  assert.equal(summary.months.reduce((s, m) => s + m.collected + m.outstanding, 0),
    one('SELECT SUM(total_amount) AS n FROM invoices').n);
  console.log('10. Dashboard summary is admin only and matches the invoice tables: PASS');
} finally {
  close();
}
