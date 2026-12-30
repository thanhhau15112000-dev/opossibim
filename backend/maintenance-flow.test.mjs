import assert from 'node:assert/strict';
import { createTestDb, startApp } from './test-support.mjs';

const { db, d1 } = createTestDb();
const app = await startApp(d1);

try {
  // Seed ADMIN + 3 STUDENT users
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-admin','admin@itc.edu.vn','Admin','ADMIN')").run();
  const adminCookie = await app.login('sub-admin', 'admin@itc.edu.vn');
  const svACookie = await app.login('sub-sv-a', 'sv.a@itc.edu.vn');
  const svBCookie = await app.login('sub-sv-b', 'sv.b@itc.edu.vn');
  const svCCookie = await app.login('sub-sv-c', 'sv.c@itc.edu.vn');

  // Set profiles & rooms (A-101, A-102 in male building A; B-201 in female building B)
  const makeProfile = (code, gender) => ({
    studentCode: code, gender, faculty: 'CNTT', phone: '0901234567',
    emergencyName: 'Phu huynh', emergencyPhone: '0907654321',
  });
  assert.equal((await app.call('/api/students/me', { method: 'PUT', cookie: svACookie, body: makeProfile('SV-M001', 'MALE') })).status, 200);
  assert.equal((await app.call('/api/students/me', { method: 'PUT', cookie: svBCookie, body: makeProfile('SV-M002', 'MALE') })).status, 200);
  assert.equal((await app.call('/api/students/me', { method: 'PUT', cookie: svCCookie, body: makeProfile('SV-F001', 'FEMALE') })).status, 200);

  // 1. Student without active stay cannot create a ticket (400 NO_ACTIVE_STAY)
  const noStayRes = await app.call('/api/maintenance', {
    method: 'POST', cookie: svACookie,
    body: { category: 'Điện', equipment: 'Quạt trần', description: 'Kêu to', priority: 'medium', sharedWithRoom: true },
  });
  assert.equal(noStayRes.status, 400);
  assert.equal((await noStayRes.json()).code, 'NO_ACTIVE_STAY');
  console.log('1. Student without active stay blocked (400 NO_ACTIVE_STAY): OK');

  // Create fresh rooms A-109 (4 beds), A-110 (4 beds), B-209 (4 beds) in seeded buildings A/B
  const rA101Res = await app.call('/api/rooms', { method: 'POST', cookie: adminCookie, body: { buildingCode: 'A', roomCode: 'A-109', floor: 1, roomType: 'STANDARD_4', capacity: 4, monthlyPrice: 800000 } });
  const rA102Res = await app.call('/api/rooms', { method: 'POST', cookie: adminCookie, body: { buildingCode: 'A', roomCode: 'A-110', floor: 1, roomType: 'STANDARD_4', capacity: 4, monthlyPrice: 800000 } });
  const rB201Res = await app.call('/api/rooms', { method: 'POST', cookie: adminCookie, body: { buildingCode: 'B', roomCode: 'B-209', floor: 2, roomType: 'AC_4', capacity: 4, monthlyPrice: 1100000 } });
  assert.equal(rA101Res.status, 201);
  assert.equal(rA102Res.status, 201);
  assert.equal(rB201Res.status, 201);
  const rA101 = (await rA101Res.json()).data;
  const rA102 = (await rA102Res.json()).data;
  const rB201 = (await rB201Res.json()).data;

  // Register, approve, and check in SV-A & SV-B into A-101; SV-C into B-201
  const bA = db.prepare("SELECT id FROM buildings WHERE code='A'").get().id;
  const bB = db.prepare("SELECT id FROM buildings WHERE code='B'").get().id;
  const bedsA101 = db.prepare('SELECT id FROM beds WHERE room_id=? ORDER BY bed_code').all(rA101.id);
  const bedsA102 = db.prepare('SELECT id FROM beds WHERE room_id=? ORDER BY bed_code').all(rA102.id);
  const bedsB201 = db.prepare('SELECT id FROM beds WHERE room_id=? ORDER BY bed_code').all(rB201.id);

  const opts = (await (await app.call('/api/registrations/options', { cookie: svACookie })).json()).data;
  const semester = opts.semesters[0].code;

  async function onboard(cookie, buildingId, roomType, bedId) {
    const reg = await app.call('/api/registrations', {
      method: 'POST', cookie,
      body: { buildingId, desiredRoomType: roomType, semester, priorityGroup: 'NONE', agreeRules: true },
    });
    assert.equal(reg.status, 201);
    const regId = (await reg.json()).data.id;
    assert.equal((await app.call(`/api/registrations/${regId}/approve`, { method: 'PATCH', cookie: adminCookie, body: {} })).status, 204);
    const stay = await app.call('/api/stays/check-in', { method: 'POST', cookie: adminCookie, body: { registrationId: regId, bedId, checkIn: '2026-12-01' } });
    assert.equal(stay.status, 201);
    return { regId, stayId: (await stay.json()).data.id };
  }

  const stayA = await onboard(svACookie, bA, 'STANDARD_4', bedsA101[0].id);
  const stayB = await onboard(svBCookie, bA, 'STANDARD_4', bedsA101[1].id);
  await onboard(svCCookie, bB, 'AC_4', bedsB201[0].id);

  // 2. SV-A creates a SHARED ticket and a PRIVATE ticket in A-101
  const sharedRes = await app.call('/api/maintenance', {
    method: 'POST', cookie: svACookie,
    body: { category: 'Điện', equipment: 'Quạt trần', description: 'Quạt trần kêu to mức 3', priority: 'urgent', sharedWithRoom: true },
  });
  assert.equal(sharedRes.status, 201);
  const sharedTicket = (await sharedRes.json()).data;
  assert.equal(sharedTicket.roomId, rA101.id);
  assert.equal(sharedTicket.sharedWithRoom, true);
  assert.equal(sharedTicket.status, 'NEW');

  const privRes = await app.call('/api/maintenance', {
    method: 'POST', cookie: svACookie,
    body: { category: 'Nội thất', equipment: 'Khóa tủ cá nhân', description: 'Gãy chìa khóa tủ', priority: 'low', sharedWithRoom: false },
  });
  assert.equal(privRes.status, 201);
  const privTicket = (await privRes.json()).data;
  assert.equal(privTicket.sharedWithRoom, false);
  console.log('2. SV-A created shared + private tickets in A-101: OK');

  // 3. Roommate SV-B sees SHARED ticket WITHOUT reporter name, and does NOT see PRIVATE ticket
  const listB = (await (await app.call('/api/maintenance', { cookie: svBCookie })).json()).data;
  assert.equal(listB.length, 1);
  assert.equal(listB[0].id, sharedTicket.id);
  assert.equal(listB[0].reportedBy, null, 'Roommate must not see reporter identity');
  assert.equal(listB[0].isOwn, false);

  // Student C in another room sees 0 tickets
  const listC = (await (await app.call('/api/maintenance', { cookie: svCCookie })).json()).data;
  assert.equal(listC.length, 0);
  console.log('3. Shared-room visibility & private masking enforced: OK');

  // 4. RBAC: Student blocked from admin actions (403)
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/start`, { method: 'PATCH', cookie: svBCookie })).status, 403);
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/complete`, { method: 'PATCH', cookie: svACookie, body: { resolutionNote: 'Done' } })).status, 403);
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/cancel`, { method: 'PATCH', cookie: svBCookie, body: { reason: 'duplicate' } })).status, 403);
  assert.equal((await app.call('/api/rooms', { cookie: svACookie })).status, 403);
  assert.equal((await app.call(`/api/registrations/${stayA.regId}/approve`, { method: 'PATCH', cookie: svBCookie, body: {} })).status, 403);
  console.log('4. RBAC blocks students on admin maintenance/rooms/registrations APIs (403): OK');

  // 5. SV-A transfers from A-101 -> A-102: still sees OWN old-room tickets attached to A-101
  assert.equal((await app.call(`/api/stays/${stayA.stayId}/transfer`, {
    method: 'POST', cookie: adminCookie,
    body: { bedId: bedsA102[0].id, reason: 'Chuyển sang phòng yên tĩnh hơn', transferDate: '2026-12-10' },
  })).status, 201);
  const listAAfter = (await (await app.call('/api/maintenance', { cookie: svACookie })).json()).data;
  assert.equal(listAAfter.length, 2);
  assert.ok(listAAfter.every((tk) => tk.roomId === rA101.id), 'Tickets stay bound to original room A-101');
  console.log('5. Reporter keeps tracking old-room tickets after transfer: OK');

  // 6. SV-B leaves A-101 -> loses read access to A-101 shared ticket
  assert.equal((await app.call(`/api/stays/${stayB.stayId}/transfer`, {
    method: 'POST', cookie: adminCookie,
    body: { bedId: bedsA102[1].id, reason: 'Đổi phòng', transferDate: '2026-12-12' },
  })).status, 201);
  const listBAfter = (await (await app.call('/api/maintenance', { cookie: svBCookie })).json()).data;
  assert.equal(listBAfter.length, 0, 'Former roommate must lose read access to shared ticket');
  console.log('6. Former roommate loses shared-ticket access after leaving room: OK');

  // 7. ADMIN lifecycle: start -> complete (with note) + cancel + invalid transitions (409/400) + notifications
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/complete`, { method: 'PATCH', cookie: adminCookie, body: { resolutionNote: 'x' } })).status, 400);
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/start`, { method: 'PATCH', cookie: adminCookie })).status, 204);
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/start`, { method: 'PATCH', cookie: adminCookie })).status, 409);
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/complete`, { method: 'PATCH', cookie: adminCookie, body: { resolutionNote: 'Đã thay tụ quạt mới' } })).status, 204);
  assert.equal((await app.call(`/api/maintenance/${sharedTicket.id}/cancel`, { method: 'PATCH', cookie: adminCookie, body: { reason: 'duplicate' } })).status, 409);
  assert.equal((await app.call(`/api/maintenance/${privTicket.id}/cancel`, { method: 'PATCH', cookie: adminCookie, body: { reason: 'not_dorm', note: 'Khóa cá nhân tự mua' } })).status, 204);

  const noticesA = (await (await app.call('/api/notifications', { cookie: svACookie })).json()).data;
  const types = noticesA.map((n) => n.type);
  assert.ok(types.includes('MAINTENANCE_STARTED'));
  assert.ok(types.includes('MAINTENANCE_COMPLETED'));
  assert.ok(types.includes('MAINTENANCE_CANCELLED'));
  console.log('7. ADMIN start/complete/cancel lifecycle + 400/409 + notifications: OK');

  console.log('✅ All maintenance flow & RBAC security tests PASSED!');
} finally {
  app.close();
}
