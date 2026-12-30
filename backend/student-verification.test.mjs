import assert from 'node:assert/strict';
import { createTestDb, startApp } from './test-support.mjs';

const { db, d1 } = createTestDb();
const app = await startApp(d1);

try {
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-admin','admin@itc.edu.vn','Admin KTX','ADMIN')").run();
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-sv1','sv1@itc.edu.vn','Nguyen Van A','STUDENT')").run();
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-sv2','sv2@itc.edu.vn','Tran Thi B','STUDENT')").run();
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-sv3','sv3@itc.edu.vn','Le Minh C','STUDENT')").run();

  const admin = await app.login('sub-admin', 'admin@itc.edu.vn');
  const sv1 = await app.login('sub-sv1', 'sv1@itc.edu.vn');
  const sv2 = await app.login('sub-sv2', 'sv2@itc.edu.vn');
  const sv3 = await app.login('sub-sv3', 'sv3@itc.edu.vn');

  // 1. ADMIN imports school roster (students are blocked 403)
  const rosterPayload = {
    records: [
      { studentCode: 'SV-202601', fullName: 'Nguyen Van A', gender: 'MALE', faculty: 'CNTT', className: 'CD24CT1', status: 'ACTIVE' },
      { studentCode: 'SV-202602', fullName: 'Tran Thi B', gender: 'FEMALE', faculty: 'Ke toan', className: 'CD24KT1', status: 'ACTIVE' },
    ],
  };
  assert.equal((await app.call('/api/students/roster', { method: 'POST', cookie: sv1, body: rosterPayload })).status, 403);
  assert.equal((await app.call('/api/students/roster', { cookie: sv1 })).status, 403);
  const imp = await app.call('/api/students/roster', { method: 'POST', cookie: admin, body: rosterPayload });
  assert.equal(imp.status, 201);
  assert.equal((await imp.json()).data.imported, 2);
  const rosterList = (await (await app.call('/api/students/roster?search=202601', { cookie: admin })).json()).data;
  assert.equal(rosterList.length, 1);
  console.log('1. ADMIN imports & searches school roster (STUDENT blocked 403): OK');

  // 2. SV1 declares exact matching info -> MATCHED
  const sv1Save = await app.call('/api/students/me', {
    method: 'PUT', cookie: sv1,
    body: { studentCode: 'SV-202601', gender: 'MALE', faculty: 'CNTT', phone: '0901234567', emergencyName: 'Ba A', emergencyPhone: '0907654321' },
  });
  assert.equal(sv1Save.status, 200);
  const sv1Data = (await sv1Save.json()).data;
  assert.equal(sv1Data.verificationStatus, 'MATCHED');
  assert.equal(sv1Data.verificationNote, null);
  console.log('2. Matching roster record auto-sets MATCHED: OK');

  // 3. SV2 declares mismatched faculty -> MISMATCH with note
  const sv2Save = await app.call('/api/students/me', {
    method: 'PUT', cookie: sv2,
    body: { studentCode: 'SV-202602', gender: 'FEMALE', faculty: 'CNTT', phone: '0901112222', emergencyName: 'Me B', emergencyPhone: '0903334444' },
  });
  assert.equal(sv2Save.status, 200);
  const sv2Data = (await sv2Save.json()).data;
  assert.equal(sv2Data.verificationStatus, 'MISMATCH');
  assert.ok(sv2Data.verificationNote.includes('FACULTY_MISMATCH'));
  console.log('3. Mismatched faculty auto-flags MISMATCH: OK');

  // 4. SV3 not in school roster -> PENDING (NOT_IN_ROSTER)
  const sv3Save = await app.call('/api/students/me', {
    method: 'PUT', cookie: sv3,
    body: { studentCode: 'SV-999999', gender: 'MALE', faculty: 'Dien tu', phone: '0905556666', emergencyName: 'Anh C', emergencyPhone: '0907778888' },
  });
  assert.equal(sv3Save.status, 200);
  const sv3Data = (await sv3Save.json()).data;
  assert.equal(sv3Data.verificationStatus, 'PENDING');
  assert.equal(sv3Data.verificationNote, 'NOT_IN_ROSTER');
  console.log('4. Unknown student code marked PENDING (NOT_IN_ROSTER): OK');

  // 5. ADMIN reviews verification list & checks physical ID card (STUDENT blocked 403)
  assert.equal((await app.call('/api/students/verification', { cookie: sv1 })).status, 403);
  assert.equal((await app.call(`/api/students/${sv1Data.id}/verify`, { method: 'PATCH', cookie: sv1, body: { decision: 'VERIFIED' } })).status, 403);
  const queue = (await (await app.call('/api/students/verification', { cookie: admin })).json()).data;
  assert.equal(queue.length, 3);
  assert.equal(queue[0].verificationStatus, 'MISMATCH'); // MISMATCH sorted first for admin

  const verified = await app.call(`/api/students/${sv1Data.id}/verify`, {
    method: 'PATCH', cookie: admin,
    body: { decision: 'VERIFIED', note: 'Đã đối chiếu thẻ sinh viên bản gốc' },
  });
  assert.equal(verified.status, 200);
  const sv1After = (await (await app.call('/api/students/me', { cookie: sv1 })).json()).data;
  assert.equal(sv1After.verificationStatus, 'VERIFIED');
  assert.ok(sv1After.cardCheckedAt);

  // Editing phone keeps VERIFIED status intact
  const sv1Edit = (await (await app.call('/api/students/me', {
    method: 'PUT', cookie: sv1,
    body: { studentCode: 'SV-202601', gender: 'MALE', faculty: 'CNTT', phone: '0909998888', emergencyName: 'Ba A', emergencyPhone: '0907654321' },
  })).json()).data;
  assert.equal(sv1Edit.verificationStatus, 'VERIFIED');

  // Notification sent to student
  const notices = (await (await app.call('/api/notifications', { cookie: sv1 })).json()).data;
  assert.ok(notices.some((n) => n.type === 'STUDENT_VERIFIED'));
  console.log('5. ADMIN card verification + notification + VERIFIED lock on contact edit: OK');

  console.log('✅ All school roster & student ID card verification tests PASSED!');
} finally {
  app.close();
}
