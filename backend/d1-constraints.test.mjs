import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
for (const file of readdirSync('d1').sort()) {
  db.exec(readFileSync(`d1/${file}`, 'utf8'));
}

// Seed base users, students, buildings, rooms, beds, approved registrations
db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-admin','admin@itc.edu.vn','BQL','ADMIN')").run();
db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-sv1','sv1@itc.edu.vn','Nam 1','STUDENT')").run();
db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-sv2','sv2@itc.edu.vn','Nam 2','STUDENT')").run();
db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-sv3','sv3@itc.edu.vn','Nữ 1','STUDENT')").run();

db.prepare("INSERT INTO students(id,user_id,student_code,gender,faculty) VALUES('s1','u-sv1','SV001','MALE','CNTT')").run();
db.prepare("INSERT INTO students(id,user_id,student_code,gender,faculty) VALUES('s2','u-sv2','SV002','MALE','CNTT')").run();
db.prepare("INSERT INTO students(id,user_id,student_code,gender,faculty) VALUES('s3','u-sv3','SV003','FEMALE','KTS')").run();

db.prepare("INSERT INTO buildings(id,code,name,gender_type) VALUES('b-male','A','Tòa A (Nam)','MALE')").run();
db.prepare("INSERT INTO buildings(id,code,name,gender_type) VALUES('b-female','B','Tòa B (Nữ)','FEMALE')").run();

db.prepare("INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price,maintenance) VALUES('r-a101','b-male','A-101',1,'STANDARD_4',2,800000,0)").run();
db.prepare("INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price,maintenance) VALUES('r-a102','b-male','A-102',1,'STANDARD_4',2,800000,1)").run();
db.prepare("INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price,maintenance) VALUES('r-b201','b-female','B-201',2,'AC_4',2,1100000,0)").run();

db.prepare("INSERT INTO beds(id,room_id,bed_code,maintenance) VALUES('bed-a101-1','r-a101','G-01',0)").run();
db.prepare("INSERT INTO beds(id,room_id,bed_code,maintenance) VALUES('bed-a101-2','r-a101','G-02',1)").run();
db.prepare("INSERT INTO beds(id,room_id,bed_code,maintenance) VALUES('bed-a102-1','r-a102','G-01',0)").run();
db.prepare("INSERT INTO beds(id,room_id,bed_code,maintenance) VALUES('bed-b201-1','r-b201','G-01',0)").run();

db.prepare("INSERT INTO registrations(id,student_id,building_id,desired_room_type,semester,status,reviewed_by_id,reviewed_at) VALUES('reg1','s1','b-male','STANDARD_4','HK1-2026','APPROVED','u-admin','2026-12-16')").run();
db.prepare("INSERT INTO registrations(id,student_id,building_id,desired_room_type,semester,status,reviewed_by_id,reviewed_at) VALUES('reg2','s2','b-male','STANDARD_4','HK1-2026','APPROVED','u-admin','2026-12-16')").run();
db.prepare("INSERT INTO registrations(id,student_id,building_id,desired_room_type,semester,status,reviewed_by_id,reviewed_at) VALUES('reg3','s3','b-female','AC_4','HK1-2026','APPROVED','u-admin','2026-12-16')").run();

// 1. Trùng mã sinh viên -> CHẶN
assert.throws(() => {
  db.prepare("INSERT INTO users(id,email,full_name,role) VALUES('u-dup','dup@itc.edu.vn','Dup','STUDENT')").run();
  db.prepare("INSERT INTO students(id,user_id,student_code,gender) VALUES('s-dup','u-dup','SV001','MALE')").run();
}, /UNIQUE constraint failed/);
console.log('1. Duplicate student_code blocked: OK');

// 2. Trùng mã phòng trong cùng tòa -> CHẶN
assert.throws(() => {
  db.prepare("INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price) VALUES('r-dup','b-male','A-101',1,'STANDARD_4',4,800000)").run();
}, /UNIQUE constraint failed/);
console.log('2. Duplicate room_code in same building blocked: OK');

// 3. Vượt sức chứa giường của phòng -> trigger bed_capacity CHẶN (ROOM_FULL)
assert.throws(() => {
  db.prepare("INSERT INTO beds(id,room_id,bed_code) VALUES('bed-a101-3','r-a101','G-03')").run();
}, /ROOM_FULL/);
console.log('3. Exceeding room bed capacity blocked (ROOM_FULL): OK');

// 4. Xếp sai khu giới tính (SV nam vào tòa nữ) -> trigger valid_stay CHẶN
assert.throws(() => {
  db.prepare("INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status) VALUES('st-wrong-gender','reg1','s1','bed-b201-1','2026-12-16',1100000,'ACTIVE')").run();
}, /INVALID_ASSIGNMENT/);
console.log('4. Wrong gender zone assignment blocked: OK');

// 5. Xếp vào phòng tạm ngưng bảo trì -> CHẶN
assert.throws(() => {
  db.prepare("INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status) VALUES('st-maint-room','reg1','s1','bed-a102-1','2026-12-16',800000,'ACTIVE')").run();
}, /INVALID_ASSIGNMENT/);
console.log('5. Maintenance room assignment blocked: OK');

// 6. Xếp vào giường đang bảo trì -> CHẶN
assert.throws(() => {
  db.prepare("INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status) VALUES('st-maint-bed','reg1','s1','bed-a101-2','2026-12-16',800000,'ACTIVE')").run();
}, /INVALID_ASSIGNMENT/);
console.log('6. Maintenance bed assignment blocked: OK');

// Xếp hợp lệ cho SV1 vào giường G-01 phòng A-101
db.prepare("INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status) VALUES('st-valid-1','reg1','s1','bed-a101-1','2026-12-16',800000,'ACTIVE')").run();

// 7. Hai sinh viên cùng nhận 1 giường ACTIVE -> CHẶN
assert.throws(() => {
  db.prepare("INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status) VALUES('st-same-bed','reg2','s2','bed-a101-1','2026-12-16',800000,'ACTIVE')").run();
}, /OVERLAP|UNIQUE constraint failed/);
console.log('7. Two students on same active bed blocked: OK');

// 8. Một sinh viên có 2 chỗ ở ACTIVE cùng lúc -> CHẶN
db.prepare("INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price,maintenance) VALUES('r-a103','b-male','A-103',1,'STANDARD_4',2,800000,0)").run();
db.prepare("INSERT INTO beds(id,room_id,bed_code,maintenance) VALUES('bed-a103-1','r-a103','G-01',0)").run();
assert.throws(() => {
  db.prepare("INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status) VALUES('st-second-stay','reg1','s1','bed-a103-1','2026-12-16',800000,'ACTIVE')").run();
}, /OVERLAP|UNIQUE constraint failed/);
console.log('8. One student with two active stays blocked: OK');

// 9. Từ chối đơn không có lý do -> CHECK constraint CHẶN
assert.throws(() => {
  db.prepare("INSERT INTO registrations(id,student_id,building_id,desired_room_type,semester,status,reject_reason) VALUES('reg-noreason','s3','b-female','AC_4','HK2-2026','REJECTED','   ')").run();
}, /CHECK constraint failed/);
console.log('9. Reject registration without reason blocked: OK');

// 10. Chỉ số điện mới < chỉ số cũ -> CHECK constraint CHẶN
db.prepare("INSERT INTO utility_rates(id,effective_from,electric_price,water_price,created_by_id) VALUES('rate1','2026-12-01',3500,15000,'u-admin')").run();
assert.throws(() => {
  db.prepare("INSERT INTO utility_readings(id,room_id,rate_id,recorded_by_id,period_start,period_end,electric_old,electric_new,water_old,water_new) VALUES('rd1','r-a101','rate1','u-admin','2026-12-01','2026-12-31',200,150,20,25)").run();
}, /CHECK constraint failed/);
console.log('10. Electric new < old reading blocked: OK');

console.log('✅ All 10 D1 integrity constraints verified!');
