import assert from 'node:assert/strict';
import { createTestDb, startApp } from './test-support.mjs';

const { db, d1 } = createTestDb();
const { call, login, close } = await startApp(d1);
const json = async (res, status) => {
  assert.equal(res.status, status, `expected ${status}, got ${res.status}`);
  return (res.headers.get('content-type') ?? '').includes('json') ? res.json() : null;
};
const profile = (over = {}) => ({
  studentCode: 'SV001', gender: 'MALE', faculty: 'CNTT', phone: '0901234567',
  emergencyName: 'Nguyen Van Cha', emergencyPhone: '0912345678', ...over,
});
const count = (sql, ...args) => db.prepare(sql).get(...args).n;

try {
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-adm','admin@itc.edu.vn','Admin','ADMIN')").run();
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-tech','tech@itc.edu.vn','Tech','TECHNICIAN')").run();
  const admin = await login('s-adm', 'admin@itc.edu.vn');
  const tech = await login('s-tech', 'tech@itc.edu.vn');
  const minh = await login('s-minh', 'minh@itc.edu.vn');
  const nam = await login('s-nam', 'nam@itc.edu.vn');
  const lan = await login('s-lan', 'lan@itc.edu.vn');

  // 1. Profile comes first: zone and registration depend on it.
  assert.equal((await json(await call('/api/registrations/options', { cookie: minh }), 409)).code, 'PROFILE_REQUIRED');
  assert.equal((await json(await call('/api/students/me', { cookie: minh }), 200)).data, null);
  await json(await call('/api/students/me', { method: 'PUT', cookie: minh, body: profile({ gender: 'OTHER' }) }), 400);
  await json(await call('/api/students/me', { method: 'PUT', cookie: minh, body: profile() }), 200);
  assert.equal((await json(await call('/api/students/me', { method: 'PUT', cookie: nam, body: profile() }), 409)).code, 'STUDENT_CODE_TAKEN');
  await json(await call('/api/students/me', { method: 'PUT', cookie: nam, body: profile({ studentCode: 'SV002' }) }), 200);
  await json(await call('/api/students/me', { method: 'PUT', cookie: lan, body: profile({ studentCode: 'SV003', gender: 'FEMALE' }) }), 200);
  assert.equal((await json(await call('/api/students/me', { method: 'PUT', cookie: minh, body: profile({ gender: 'FEMALE' }) }), 409)).code, 'PROFILE_LOCKED');
  const edited = await json(await call('/api/students/me', { method: 'PUT', cookie: minh, body: profile({ phone: '0987654321' }) }), 200);
  assert.equal(edited.data.phone, '0987654321');
  await json(await call('/api/students/me', { cookie: admin }), 403);
  console.log('01. Profile: required, unique code, gender locked, contact editable: PASS');

  // 2. Options follow the student's zone.
  const { data: options } = await json(await call('/api/registrations/options', { cookie: minh }), 200);
  assert.equal(options.semesters.length, 2);
  assert.deepEqual(options.buildings.map((b) => [b.code, b.roomTypes]), [['A', ['STANDARD_4']]]);
  const [semester, nextSemester] = options.semesters;
  const reg = (over = {}) => ({ buildingId: 'demo-a', desiredRoomType: 'STANDARD_4', semester, ...over });
  assert.equal((await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ buildingId: 'demo-b', desiredRoomType: 'AC_4' }) }), 400)).code, 'INVALID_CHOICE');
  assert.equal((await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ semester: '2000-2001 HK1' }) }), 400)).code, 'INVALID_SEMESTER');
  const { data: minhReg } = await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg() }), 201);
  assert.equal((await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg() }), 409)).code, 'DUPLICATE_REGISTRATION');
  const { data: namReg } = await json(await call('/api/registrations', { method: 'POST', cookie: nam, body: reg() }), 201);
  const { data: lanReg } = await json(await call('/api/registrations', { method: 'POST', cookie: lan, body: reg({ buildingId: 'demo-b', desiredRoomType: 'AC_4' }) }), 201);
  await json(await call('/api/registrations', { method: 'POST', cookie: admin, body: reg() }), 403);
  console.log('02. Registration: zone-filtered options, semester check, one live application: PASS');

  // 3. Scope and review.
  assert.equal((await json(await call('/api/registrations', { cookie: admin }), 200)).data.length, 3);
  const own = (await json(await call('/api/registrations', { cookie: nam }), 200)).data;
  assert.deepEqual(own.map((r) => r.id), [namReg.id]);
  await json(await call('/api/registrations', { cookie: tech }), 403);
  await json(await call(`/api/registrations/${minhReg.id}/approve`, { method: 'PATCH', cookie: minh, body: {} }), 403);
  await json(await call(`/api/registrations/${minhReg.id}/reject`, { method: 'PATCH', cookie: admin, body: { reason: '' } }), 400);
  const noJson = await call(`/api/registrations/${minhReg.id}/approve`, { method: 'PATCH', cookie: admin });
  assert.equal(noJson.status, 403);
  for (const id of [minhReg.id, namReg.id, lanReg.id]) {
    await json(await call(`/api/registrations/${id}/approve`, { method: 'PATCH', cookie: admin, body: {} }), 204);
  }
  assert.equal((await json(await call(`/api/registrations/${minhReg.id}/reject`, { method: 'PATCH', cookie: admin, body: { reason: 'Hết chỗ' } }), 409)).code, 'ALREADY_REVIEWED');
  await json(await call('/api/registrations/missing/approve', { method: 'PATCH', cookie: admin, body: {} }), 404);
  const minhNotes = (await json(await call('/api/notifications', { cookie: minh }), 200)).data;
  assert.deepEqual(minhNotes.map((n) => [n.type, n.message]), [['REGISTRATION_APPROVED', semester]]);
  assert.equal((await json(await call('/api/registrations', { cookie: admin }), 200)).data.filter((r) => r.needsBed).length, 3);
  console.log('03. Review: ADMIN only, reason required, decided once, student notified: PASS');

  // 4. Bed choice and check-in.
  const beds = (await json(await call(`/api/beds/available?registrationId=${minhReg.id}`, { cookie: admin }), 200)).data;
  assert.ok(beds.length > 0 && beds.every((b) => b.buildingCode === 'A'));
  await json(await call(`/api/beds/available?registrationId=${minhReg.id}`, { cookie: minh }), 403);
  const checkIn = (registrationId, bedId, date = '2025-09-01') =>
    call('/api/stays/check-in', { method: 'POST', cookie: admin, body: { registrationId, bedId, checkIn: date } });
  assert.equal((await json(await checkIn(minhReg.id, 'demo-b201-1'), 400)).code, 'INVALID_ASSIGNMENT');
  assert.equal((await json(await checkIn(minhReg.id, 'demo-a101-1', '2999-01-01'), 400)).code, 'INVALID_DATE');
  const { data: minhStay } = await json(await checkIn(minhReg.id, 'demo-a101-1'), 201);
  assert.equal((await json(await checkIn(minhReg.id, 'demo-a101-2'), 409)).code, 'REGISTRATION_NOT_READY');
  const noticesBefore = count('SELECT COUNT(*) n FROM notifications');
  assert.equal((await json(await checkIn(namReg.id, 'demo-a101-1'), 409)).code, 'CONFLICT');
  assert.equal(count('SELECT COUNT(*) n FROM notifications'), noticesBefore, 'failed check-in must not leave a notification');
  const roomBeds = (await json(await call('/api/rooms/demo-a101/beds', { cookie: admin }), 200)).data;
  assert.equal(roomBeds.find((b) => b.id === 'demo-a101-1').studentCode, 'SV001');
  const roomA101 = (await json(await call('/api/rooms', { cookie: admin }), 200)).data.find((r) => r.id === 'demo-a101');
  assert.equal(roomA101.occupiedBeds, 1);
  assert.equal(roomA101.genderType, 'MALE');
  await json(await checkIn(lanReg.id, 'demo-b201-1'), 201);
  assert.equal((await json(await call('/api/notifications', { cookie: minh }), 200)).data[0].message, 'A · A-101 · G-01');
  console.log('04. Check-in: zone and date checked, one bed per stay, atomic notice: PASS');

  // 5. Bed maintenance hides the bed from assignment.
  await json(await call('/api/beds/demo-a102-1', { method: 'PATCH', cookie: admin, body: { maintenance: true } }), 204);
  await json(await call('/api/beds/missing', { method: 'PATCH', cookie: admin, body: { maintenance: true } }), 404);
  const namBeds = (await json(await call(`/api/beds/available?registrationId=${namReg.id}`, { cookie: admin }), 200)).data;
  assert.ok(!namBeds.some((b) => b.id === 'demo-a102-1' || b.id === 'demo-a101-1'));
  assert.equal((await json(await checkIn(namReg.id, 'demo-a102-1'), 400)).code, 'INVALID_ASSIGNMENT');
  await json(await checkIn(namReg.id, 'demo-a102-2'), 201);
  console.log('05. Bed maintenance: excluded from options and blocked by D1: PASS');

  // 6. Transfer.
  const transfer = (stayId, body) => call(`/api/stays/${stayId}/transfer`, { method: 'POST', cookie: admin, body });
  const move = { bedId: 'demo-a101-3', reason: 'Đổi theo nguyện vọng', transferDate: '2025-10-16' };
  assert.equal((await json(await transfer(minhStay.id, { ...move, transferDate: '2025-08-01' }), 400)).code, 'INVALID_DATE');
  assert.equal((await json(await transfer(minhStay.id, { ...move, bedId: 'demo-a101-1' }), 400)).code, 'SAME_BED');
  assert.equal((await json(await transfer(minhStay.id, { ...move, bedId: 'demo-a102-2' }), 409)).code, 'CONFLICT');
  assert.equal(db.prepare('SELECT status FROM stays WHERE id=?').get(minhStay.id).status, 'ACTIVE', 'failed transfer rolls back');
  assert.equal((await json(await transfer(minhStay.id, { ...move, bedId: 'demo-b201-2' }), 400)).code, 'INVALID_ASSIGNMENT');
  const { data: moved } = await json(await transfer(minhStay.id, move), 201);
  const rows = db.prepare('SELECT id,status,check_in,check_out,transfer_reason FROM stays WHERE student_id=(SELECT student_id FROM stays WHERE id=?) ORDER BY check_in').all(minhStay.id);
  assert.deepEqual(rows.map((r) => [r.status, r.check_in, r.check_out]), [['TRANSFERRED', '2025-09-01', '2025-10-16'], ['ACTIVE', '2025-10-16', null]]);
  assert.equal(rows[1].id, moved.toStayId);
  assert.equal((await json(await transfer(minhStay.id, { ...move, bedId: 'demo-a101-4' }), 409)).code, 'STAY_CLOSED');
  assert.equal((await json(await call('/api/notifications', { cookie: minh }), 200)).data[0].type, 'TRANSFERRED');
  console.log('06. Transfer: date and bed checked, atomic, history kept, closed stay rejected: PASS');

  // 7. Renewal keeps the bed and does not ask for a new one.
  const { data: renewal } = await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ semester: nextSemester }) }), 201);
  await json(await call(`/api/registrations/${renewal.id}/approve`, { method: 'PATCH', cookie: admin, body: {} }), 204);
  const renewed = (await json(await call('/api/registrations', { cookie: admin }), 200)).data.find((r) => r.id === renewal.id);
  assert.equal(renewed.needsBed, 0);
  console.log('07. Renewal: approved application keeps the current bed: PASS');

  // 8. Residents and stay history scope.
  const active = (await json(await call('/api/stays', { cookie: admin }), 200)).data;
  assert.deepEqual(active.map((s) => s.studentCode).sort(), ['SV001', 'SV002', 'SV003']);
  assert.equal(active.find((s) => s.studentCode === 'SV001').emergencyPhone, '0912345678');
  assert.equal((await json(await call('/api/stays', { cookie: minh }), 200)).data.length, 2);
  await json(await call('/api/stays', { cookie: tech }), 403);
  await json(await call('/api/stays?status=BAD', { cookie: admin }), 400);
  console.log('08. Stays: ADMIN sees residents, a student only their history: PASS');

  // 9. Notifications belong to their owner.
  const [latest] = (await json(await call('/api/notifications', { cookie: minh }), 200)).data;
  await json(await call(`/api/notifications/${latest.id}/read`, { method: 'PATCH', cookie: nam, body: {} }), 404);
  await json(await call(`/api/notifications/${latest.id}/read`, { method: 'PATCH', cookie: minh, body: {} }), 204);
  await json(await call('/api/notifications/read-all', { method: 'PATCH', cookie: minh, body: {} }), 204);
  assert.ok((await json(await call('/api/notifications', { cookie: minh }), 200)).data.every((n) => n.readAt));
  assert.equal((await json(await call('/api/notifications', { cookie: tech }), 200)).data.length, 0);
  console.log('09. Notifications: own inbox, mark one or all as read: PASS');

  console.log('\n✅ All 9 dorm workflow cases PASSED!');
} finally {
  close();
}
