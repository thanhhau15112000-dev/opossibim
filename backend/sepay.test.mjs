import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import { createApp } from './dist/app.js';

const sql = new DatabaseSync(':memory:');
for (const file of readdirSync('d1').sort()) sql.exec(readFileSync('d1/' + file,'utf8'));
sql.exec(`
  INSERT INTO users(id,email,full_name,role) VALUES('u','test@example.org','Test','STUDENT');
  INSERT INTO students(id,user_id,student_code,gender) VALUES('s','u','SV001','MALE');
  INSERT INTO invoices VALUES('i','s','KTX000123','2026-12','2026-12-31',580000,'UNPAID');
  INSERT INTO invoices VALUES('a','s','KTX202609001','2026-09','2026-10-15',580000,'UNPAID');
  INSERT INTO invoices VALUES('b','s','KTX202609002','2026-08','2026-09-15',580000,'UNPAID');
  INSERT INTO invoices VALUES('c','s','KTX202609100','2026-07','2026-08-15',580000,'UNPAID');
`);
const db = {
  prepare: query => ({bind: (...args) => () => sql.prepare(query).run(...args)}),
  batch(queries) {
    sql.exec('BEGIN');
    try { queries.forEach(run => run()); sql.exec('COMMIT'); }
    catch (error) { sql.exec('ROLLBACK'); throw error; }
  },
};
const sepay = { secret: 'test-only', account: '0000000001' };
const server = createApp({db, googleClientId:'test', appOrigin:'https://example.org', sepay}).listen(0,'127.0.0.1');
await once(server,'listening');
async function send(changes, status = 200, age = 0, secret = sepay.secret) {
  const body = JSON.stringify({id:1,accountNumber:sepay.account,transferType:'in',
    content:'KTX000123',code:null,transferAmount:580000,...changes}, null, 2);
  const stamp = String(Math.floor(Date.now()/1000)-age);
  const signature = createHmac('sha256',secret).update(stamp+'.'+body).digest('hex');
  const res = await fetch('http://127.0.0.1:'+server.address().port+'/api/webhooks/sepay',{
    method:'POST', body, headers:{'Content-Type':'application/json',
      'X-SePay-Timestamp':stamp,'X-SePay-Signature':'sha256='+signature},
  });
  assert.equal(res.status,status);
  if(status===200) assert.deepEqual(await res.json(),{success:true});
}
const scalar = query => Object.values(sql.prepare(query).get())[0];
try {
  await send({},401,0,'wrong');
  await send({},401,310);
  await send({transferAmount:0},400);
  await send({transferType:'out'});
  await send({accountNumber:'other'});
  sql.exec("CREATE TRIGGER fail BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT,'test'); END");
  await send({},503);
  sql.exec('DROP TRIGGER fail');
  assert.equal(scalar('SELECT count(*) FROM bank_transactions'),0);
  await send({id:2,transferAmount:579999});
  await send({id:3,transferAmount:580001});
  await send({id:4,content:'unknown'});
  await send({id:4});
  assert.equal(scalar('SELECT status FROM invoices'),'UNPAID');
  await Promise.all([send({}),send({})]);
  await send({id:5});
  assert.equal(scalar('SELECT status FROM invoices'),'PAID');
  assert.equal(scalar('SELECT count(*) FROM payments'),1);
  assert.equal(scalar('SELECT count(*) FROM notifications'),1);
  assert.equal(scalar("SELECT count(*) FROM bank_transactions WHERE status='MATCHED'"),1);
  assert.equal(scalar("SELECT count(*) FROM bank_transactions WHERE status='REVIEW'"),4);
  console.log('SePay signature, retry, rollback and reconciliation passed');

  // The bank adds its own text around the invoice code; the code is read from the content.
  const statusOf = id => scalar(`SELECT status FROM invoices WHERE id='${id}'`);
  const held = id => scalar(`SELECT status FROM bank_transactions WHERE sepay_id='${id}'`);
  // A longer number that starts with a real code (the 1000th invoice of a month) must not pay the 100th.
  await send({id:20,content:'KTX2026091000'});
  await send({id:21,content:'KTX202609001 KTX202609002'});
  await send({id:22,content:'MBVCB.1 KTX202609001 chuyen tien',transferAmount:579000});
  await send({id:23,content:'KTX-202609-001'});
  for (const id of [20,21,22,23]) assert.equal(held(id),'REVIEW',`transfer ${id} is held`);
  assert.deepEqual(['a','b','c'].map(statusOf),['UNPAID','UNPAID','UNPAID']);
  await send({id:24,content:'MBVCB.123.ktx202609001.CT tu 0123 toi KTX'});
  assert.equal(statusOf('a'),'PAID');
  await send({id:25,content:'NGUYEN VAN A KTX202609002 FT26356',code:'FT26356'});
  assert.equal(statusOf('b'),'PAID');
  await send({id:26,content:'thanh toan',code:'KTX202609100'});
  assert.equal(statusOf('c'),'PAID');
  await send({id:27,content:'lan hai KTX202609001'});
  assert.equal(held(27),'REVIEW','a paid invoice takes no second payment');
  assert.equal(scalar('SELECT count(*) FROM payments'),4);
  console.log('SePay reads the invoice code inside the transfer content, and holds anything ambiguous');
} finally { server.close(); sql.close(); }
