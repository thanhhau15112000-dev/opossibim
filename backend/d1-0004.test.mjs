import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

// Apply 0001-0003, add billing rows like a live D1 would have, then apply 0004 on top.
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
const files = readdirSync('d1').sort();
const target = files.find(f => f.startsWith('0004_'));
assert.ok(target, '0004 migration must exist');
for (const file of files.filter(f => f < target)) db.exec(readFileSync(`d1/${file}`, 'utf8'));

const run = sql => db.prepare(sql).run();
run("INSERT INTO users(id,email,full_name,role) VALUES('u-admin','admin@itc.edu.vn','BQL','ADMIN')");
run("INSERT INTO users(id,email,full_name,role) VALUES('u-sv1','sv1@itc.edu.vn','SV 1','STUDENT')");
run("INSERT INTO students(id,user_id,student_code,gender) VALUES('s1','u-sv1','SV001','MALE')");
run("INSERT INTO buildings(id,code,name,gender_type) VALUES('b1','A','Tòa A','MALE')");
run("INSERT INTO rooms(id,building_id,room_code,floor,room_type,capacity,monthly_price) VALUES('r1','b1','A-101',1,'STANDARD_4',2,800000)");
run("INSERT INTO beds(id,room_id,bed_code) VALUES('bed1','r1','G-01')");
run("INSERT INTO registrations(id,student_id,building_id,desired_room_type,semester,status) VALUES('reg1','s1','b1','STANDARD_4','HK1-2026','APPROVED')");
run("INSERT INTO stays(id,registration_id,student_id,bed_id,check_in,monthly_price,status) VALUES('st1','reg1','s1','bed1','2026-11-01',800000,'ACTIVE')");
run("INSERT INTO utility_rates(id,effective_from,electric_price,water_price,created_by_id) VALUES('rate1','2026-11-01',3500,15000,'u-admin')");
run("INSERT INTO utility_readings(id,room_id,rate_id,recorded_by_id,period_start,period_end,electric_old,electric_new,water_old,water_new) VALUES('rd1','r1','rate1','u-admin','2026-11-01','2026-12-01',100,140,10,12)");
run("INSERT INTO invoices(id,student_id,invoice_code,billing_month,due_date,total_amount) VALUES('inv-old','s1','HD-2026-11','2026-11','2026-12-10',940000)");
run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,resident_days,amount) VALUES('it-room','inv-old','st1','ROOM','2026-11-01','2026-12-01',30,800000)");
run("INSERT INTO invoice_items(id,invoice_id,stay_id,reading_id,kind,period_start,period_end,resident_days,total_resident_days,amount) VALUES('it-elec','inv-old','st1','rd1','ELECTRICITY','2026-11-01','2026-12-01',30,30,140000)");
run("INSERT INTO bank_transactions(id,sepay_id,received_at,account_number,description,amount,status) VALUES('tx1','sepay-1','2026-12-02','0123','HD-2026-11',940000,'MATCHED')");
run("INSERT INTO payments(id,invoice_id,transaction_id,confirmed_at) VALUES('pay-old','inv-old','tx1','2026-12-02')");

db.exec(readFileSync(`d1/${target}`, 'utf8'));

// 1. Existing rows survive the rebuild and old payments become bank payments.
assert.deepEqual({ ...db.prepare("SELECT method,transaction_id FROM payments WHERE id='pay-old'").get() },
  { method: 'BANK', transaction_id: 'tx1' });
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM invoice_items WHERE invoice_id='inv-old'").get().n, 2);
assert.equal(db.prepare("SELECT status FROM invoices WHERE id='inv-old'").get().status, 'PAID');
console.log('1. Existing payments and invoice lines preserved: OK');

// 2. Family contact columns exist on students.
run("UPDATE students SET emergency_name='Phụ huynh', emergency_phone='0909000111' WHERE id='s1'");
console.log('2. Student emergency contact stored: OK');

run("INSERT INTO invoices(id,student_id,invoice_code,billing_month,due_date,total_amount) VALUES('inv-new','s1','HD-2026-12','2026-12','2027-01-10',950000)");

// 3. Damage line needs a note, a single handover date and no resident days.
assert.throws(() => run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,amount) VALUES('d-bad','inv-new','st1','DAMAGE','2026-12-20','2026-12-20',150000)"), /CHECK constraint failed/);
assert.throws(() => run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,amount,note) VALUES('d-bad2','inv-new','st1','DAMAGE','2026-12-01','2026-12-20',150000,'Gãy khóa tủ')"), /CHECK constraint failed/);
run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,amount,note) VALUES('d1','inv-new','st1','DAMAGE','2026-12-20','2026-12-20',150000,'Gãy khóa tủ')");
run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,amount,note) VALUES('d2','inv-new','st1','DAMAGE','2026-12-20','2026-12-20',50000,'Mất chìa khóa')");
console.log('3. Damage lines validated, several allowed on one handover day: OK');

// 4. Usage lines keep their old rules.
assert.throws(() => run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,resident_days,amount) VALUES('r-dup','inv-new','st1','ROOM','2026-11-01','2026-12-01',30,800000)"), /UNIQUE constraint failed/);
assert.throws(() => run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,amount) VALUES('r-nodays','inv-new','st1','ROOM','2026-12-01','2026-12-20',500000)"), /CHECK constraint failed/);
assert.throws(() => run("INSERT INTO invoice_items(id,invoice_id,stay_id,kind,period_start,period_end,resident_days,amount) VALUES('w-noread','inv-new','st1','WATER','2026-12-01','2026-12-20',19,30000)"), /CHECK constraint failed/);
console.log('4. Usage line rules unchanged: OK');

// 5. Cash payment needs the recording staff member and no bank transaction.
assert.throws(() => run("INSERT INTO payments(id,invoice_id,method,confirmed_at) VALUES('c-bad','inv-new','CASH','2026-12-21')"), /CHECK constraint failed/);
assert.throws(() => run("INSERT INTO payments(id,invoice_id,method,transaction_id,recorded_by_id,confirmed_at) VALUES('c-bad2','inv-new','CASH','tx1','u-admin','2026-12-21')"), /CHECK constraint failed/);
run("INSERT INTO payments(id,invoice_id,method,recorded_by_id,confirmed_at) VALUES('c1','inv-new','CASH','u-admin','2026-12-21')");
assert.equal(db.prepare("SELECT status FROM invoices WHERE id='inv-new'").get().status, 'PAID');
console.log('5. Cash payment recorded and invoice marked PAID: OK');

// 6. A paid invoice cannot be paid again. A bank transfer must match the full amount.
run("INSERT INTO users(id,email,full_name,role) VALUES('u-sv2','sv2@itc.edu.vn','SV 2','STUDENT')");
run("INSERT INTO students(id,user_id,student_code,gender) VALUES('s2','u-sv2','SV002','MALE')");
run("INSERT INTO invoices(id,student_id,invoice_code,billing_month,due_date,total_amount) VALUES('inv-s2','s2','HD-2026-12-2','2026-12','2027-01-10',580000)");
assert.throws(() => run("INSERT INTO payments(id,invoice_id,method,recorded_by_id,confirmed_at) VALUES('c-again','inv-new','CASH','u-admin','2026-12-22')"), /INVALID_PAYMENT|UNIQUE constraint failed/);
run("INSERT INTO bank_transactions(id,sepay_id,received_at,account_number,description,amount,status) VALUES('tx2','sepay-2','2026-12-22','0123','HD-2026-12-2',400000,'REVIEW')");
assert.throws(() => run("INSERT INTO payments(id,invoice_id,method,transaction_id,confirmed_at) VALUES('b-short','inv-s2','BANK','tx2','2026-12-22')"), /INVALID_PAYMENT/);
console.log('6. Double payment and short bank transfer blocked: OK');

console.log('✅ Migration 0004 verified on pre-existing data!');
