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
  assert.match(options.semesters[0].start, /^\d{4}-(08|02|06)-01$/);
  assert.ok(options.semesters[0].end > options.semesters[0].start);
  assert.deepEqual(options.buildings.map((b) => [b.code, b.roomTypes]), [['A', [
    { type: 'STANDARD_4', priceFrom: 700000, priceTo: 800000, capacityFrom: 8, capacityTo: 10, freeBeds: 18 },
  ]]]);
  const [semester, nextSemester] = options.semesters.map((s) => s.code);
  const reg = (over = {}) => ({ buildingId: 'demo-a', desiredRoomType: 'STANDARD_4', semester, priorityGroup: 'NONE', agreeRules: true, ...over });
  await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ agreeRules: false }) }), 400);
  await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ priorityGroup: 'VIP' }) }), 400);
  await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ note: 'x'.repeat(301) }) }), 400);
  assert.equal((await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ buildingId: 'demo-b', desiredRoomType: 'AC_4' }) }), 400)).code, 'INVALID_CHOICE');
  assert.equal((await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg({ semester: '2000-2001 HK1' }) }), 400)).code, 'INVALID_SEMESTER');
  const { data: minhReg } = await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg() }), 201);
  assert.equal((await json(await call('/api/registrations', { method: 'POST', cookie: minh, body: reg() }), 409)).code, 'DUPLICATE_REGISTRATION');
  const { data: namReg } = await json(await call('/api/registrations', { method: 'POST', cookie: nam, body: reg({ priorityGroup: 'POOR', note: '  Xin ở tầng thấp  ' }) }), 201);
  const { data: lanReg } = await json(await call('/api/registrations', { method: 'POST', cookie: lan, body: reg({ buildingId: 'demo-b', desiredRoomType: 'AC_4' }) }), 201);
  await json(await call('/api/registrations', { method: 'POST', cookie: admin, body: reg() }), 403);
  console.log('02. Registration: zone-filtered options with price and free beds, rules accepted, priority and note checked: PASS');

  // 3. Scope and review.
  assert.equal((await json(await call('/api/registrations', { cookie: admin }), 200)).data.length, 3);
  const own = (await json(await call('/api/registrations', { cookie: nam }), 200)).data;
  assert.deepEqual(own.map((r) => [r.id, r.priorityGroup, r.note]), [[namReg.id, 'POOR', 'Xin ở tầng thấp']]);
  assert.equal(db.prepare('SELECT note FROM registrations WHERE id=?').get(minhReg.id).note, null, 'blank note is stored as NULL');
  await json(await call('/api/registrations', { cookie: tech }), 403);
  await json(await call(`/api/registrations/${minhReg.id}/approve`, { method: 'PATCH', cookie: minh, body: {} }), 403);
  await json(await call(`/api/registrations/${minhReg.id}/reject`, { method: 'PATCH', cookie: admin, body: { reason: '' } }), 400);
  const noJson = await call(`/api/registrations/${minhReg.id}/approve`, { method: 'PATCH', cookie: admin });
  assert.equal(noJson.status, 403);
  await json(await call(`/api/registrations/${namReg.id}/approve`, { method: 'PATCH', cookie: admin, body: { note: 'x'.repeat(301) } }), 400);
  await json(await call(`/api/registrations/${namReg.id}/approve`, { method: 'PATCH', cookie: admin, body: { note: '  Mang giấy tờ hộ nghèo  ' } }), 204);
  for (const id of [minhReg.id, lanReg.id]) {
    await json(await call(`/api/registrations/${id}/approve`, { method: 'PATCH', cookie: admin, body: {} }), 204);
  }
  const namNotes = (await json(await call('/api/notifications', { cookie: nam }), 200)).data;
  assert.deepEqual(namNotes.map((n) => [n.type, n.message, n.note]), [['REGISTRATION_APPROVED', semester, 'Mang giấy tờ hộ nghèo']]);
  assert.equal((await json(await call('/api/registrations', { cookie: nam }), 200)).data[0].reviewNote, 'Mang giấy tờ hộ nghèo');
  assert.equal((await json(await call(`/api/registrations/${minhReg.id}/reject`, { method: 'PATCH', cookie: admin, body: { reason: 'Hết chỗ' } }), 409)).code, 'ALREADY_REVIEWED');
  await json(await call('/api/registrations/missing/approve', { method: 'PATCH', cookie: admin, body: {} }), 404);
  const minhNotes = (await json(await call('/api/notifications', { cookie: minh }), 200)).data;
  assert.deepEqual(minhNotes.map((n) => [n.type, n.message, n.note]), [['REGISTRATION_APPROVED', semester, null]]);
  assert.equal((await json(await call('/api/registrations', { cookie: admin }), 200)).data.filter((r) => r.needsBed).length, 3);
  console.log('03. Review: ADMIN only, reason required, optional approval note sent with the notice, decided once: PASS');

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
  assert.deepEqual(roomA101.beds, ['occupied', ...Array(7).fill('free')]);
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

  // 10. A student sees their own room; roommates by name and faculty only.
  const namStay = active.find((s) => s.studentCode === 'SV002');
  await json(await transfer(namStay.id, { bedId: 'demo-a101-4', reason: 'Ghép phòng', transferDate: '2025-11-01' }), 201);
  const { data: myRoom } = await json(await call('/api/stays/my-room', { cookie: minh }), 200);
  assert.deepEqual([myRoom.buildingCode, myRoom.roomCode], ['A', 'A-101']);
  assert.equal(myRoom.myBedId, undefined);
  assert.deepEqual(myRoom.beds.filter((b) => b.mine).map((b) => b.id), ['demo-a101-3']);
  const roommate = myRoom.beds.find((b) => b.id === 'demo-a101-4');
  assert.deepEqual([roommate.studentName, roommate.faculty, roommate.mine], [namStay.studentName, 'CNTT', 0]);
  const publicKeys = ['id', 'bedCode', 'maintenance', 'studentName', 'faculty', 'mine'];
  assert.ok(myRoom.beds.every((b) => Object.keys(b).every((k) => publicKeys.includes(k))), 'no private field reaches a roommate');
  assert.equal(myRoom.beds.filter((b) => b.studentName).length, 2);
  const hoa = await login('s-hoa', 'hoa@itc.edu.vn');
  assert.equal((await json(await call('/api/stays/my-room', { cookie: hoa }), 200)).data, null);
  await json(await call('/api/stays/my-room', { cookie: admin }), 403);
  const adminBed = (await json(await call('/api/rooms/demo-a101/beds', { cookie: admin }), 200)).data.find((b) => b.id === 'demo-a101-4');
  assert.deepEqual([adminBed.studentCode, adminBed.phone, adminBed.emergencyPhone], ['SV002', '0901234567', '0912345678']);
  console.log('10. My room: own room only, roommates public fields, ADMIN keeps full details: PASS');

  // 11. Room edits: beds follow capacity, used beds and history are protected.
  const editRoom = (id, over = {}, cookie = admin) => call(`/api/rooms/${id}`, { method: 'PUT', cookie, body: {
    roomCode: 'A-102', floor: 1, roomType: 'STANDARD_4', capacity: 10, monthlyPrice: 700000, maintenance: false, ...over } });
  const roomOf = async (id) => (await json(await call('/api/rooms', { cookie: admin }), 200)).data.find((r) => r.id === id);
  const bedCodes = (id) => db.prepare('SELECT bed_code AS c FROM beds WHERE room_id=? ORDER BY bed_code').all(id).map((r) => r.c);
  await json(await editRoom('demo-a102', { capacity: 6, roomCode: 'A-104', floor: 2, monthlyPrice: 750000 }), 200);
  const a104 = await roomOf('demo-a102');
  assert.deepEqual([a104.roomCode, a104.floor, a104.monthlyPrice, a104.bedCount], ['A-104', 2, 750000, 6]);
  assert.deepEqual(bedCodes('demo-a102'), ['G-01', 'G-02', 'G-03', 'G-04', 'G-05', 'G-06']);
  await json(await editRoom('demo-a102', { capacity: 8 }), 200);
  assert.deepEqual(bedCodes('demo-a102').slice(-2), ['G-07', 'G-08']);
  const a101Beds = bedCodes('demo-a101');
  assert.equal((await json(await editRoom('demo-a101', { roomCode: 'A-101', capacity: 2 }), 409)).code, 'BEDS_IN_USE');
  assert.deepEqual(bedCodes('demo-a101'), a101Beds, 'a refused edit changes nothing');
  assert.equal((await json(await editRoom('demo-a102', { roomCode: 'A-101' }), 409)).code, 'ROOM_EXISTS');
  await json(await editRoom('demo-a101', { roomCode: 'A-101', capacity: 8, monthlyPrice: 800000, maintenance: true }), 200);
  assert.deepEqual([(await roomOf('demo-a101')).status, (await roomOf('demo-a101')).roomMaintenance], ['MAINTENANCE', 1]);
  assert.equal(count("SELECT COUNT(*) AS n FROM stays s JOIN beds b ON b.id=s.bed_id WHERE b.room_id='demo-a101' AND s.status='ACTIVE'"), 2, 'residents stay during maintenance');
  await json(await editRoom('demo-a101', { roomCode: 'A-101', capacity: 8, monthlyPrice: 800000 }), 200);
  assert.equal((await roomOf('demo-a101')).status, 'AVAILABLE');
  await json(await editRoom('demo-a102', { capacity: 0 }), 400);
  await json(await editRoom('missing'), 404);
  await json(await editRoom('demo-a102', {}, minh), 403);
  assert.equal((await json(await call('/api/rooms/demo-a102', { method: 'DELETE', cookie: admin }), 409)).code, 'ROOM_HAS_HISTORY');
  const { data: spare } = await json(await call('/api/rooms', { method: 'POST', cookie: admin,
    body: { buildingCode: 'A', roomCode: 'A-199', floor: 1, roomType: 'STANDARD_4', capacity: 8, monthlyPrice: 800000 } }), 201);
  await json(await call(`/api/rooms/${spare.id}`, { method: 'DELETE', cookie: minh }), 403);
  await json(await call(`/api/rooms/${spare.id}`, { method: 'DELETE', cookie: admin }), 204);
  assert.equal(await roomOf(spare.id), undefined);
  assert.equal(count('SELECT COUNT(*) AS n FROM beds WHERE room_id=?', spare.id), 0);
  await json(await call(`/api/rooms/${spare.id}`, { method: 'DELETE', cookie: admin }), 404);
  console.log('11. Rooms: edit, beds follow capacity, used beds and history protected: PASS');

  // 12. Bed edits: code unique within the room, maintenance unchanged by a rename refusal.
  const editBed = (id, body, cookie = admin) => call(`/api/beds/${id}`, { method: 'PATCH', cookie, body });
  await json(await editBed('demo-a101-8', { maintenance: true, bedCode: 'G-08A' }), 204);
  assert.deepEqual({ ...db.prepare("SELECT bed_code AS c, maintenance AS m FROM beds WHERE id='demo-a101-8'").get() }, { c: 'G-08A', m: 1 });
  assert.equal((await json(await editBed('demo-a101-8', { maintenance: false, bedCode: 'G-01' }), 409)).code, 'BED_EXISTS');
  assert.equal(db.prepare("SELECT maintenance AS m FROM beds WHERE id='demo-a101-8'").get().m, 1);
  await json(await editBed('demo-a101-8', { maintenance: false }), 204);
  assert.equal(db.prepare("SELECT bed_code AS c FROM beds WHERE id='demo-a101-8'").get().c, 'G-08A');
  await json(await editBed('demo-a101-8', { maintenance: false, bedCode: '  ' }), 400);
  await json(await editBed('missing', { maintenance: false }), 404);
  await json(await editBed('demo-a101-8', { maintenance: false }, minh), 403);
  console.log('12. Beds: code unique within the room, maintenance toggle: PASS');

  console.log('\n✅ All 12 dorm workflow cases PASSED!');
} finally {
  close();
}
