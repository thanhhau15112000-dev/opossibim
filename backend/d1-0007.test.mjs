import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

// Apply 0001-0006 with a technician account like a live D1 may have, then apply 0007 on top.
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
const files = readdirSync('d1').sort();
const target = files.find(f => f.startsWith('0007_'));
assert.ok(target, '0007 migration must exist');
for (const file of files.filter(f => f < target)) db.exec(readFileSync(`d1/${file}`, 'utf8'));

const run = sql => db.prepare(sql).run();
run("INSERT INTO users(id,email,full_name,role) VALUES('adm','adm@itc.edu.vn','Admin','ADMIN')");
run("INSERT INTO users(id,email,full_name,role) VALUES('tech','tech@itc.edu.vn','Tech','TECHNICIAN')");
run("INSERT INTO sessions VALUES('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','adm',0,9999999999)");
run("INSERT INTO sessions VALUES('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','tech',0,9999999999)");

db.exec(readFileSync(`d1/${target}`, 'utf8'));

const active = db.prepare('SELECT id, is_active FROM users ORDER BY id').all().map(u => [u.id, u.is_active]);
assert.deepEqual(active, [['adm', 1], ['tech', 0]]);
assert.deepEqual(db.prepare('SELECT id FROM sessions').all().map(s => s.id), ['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa']);
console.log('1. Existing technician account deactivated and signed out, ADMIN untouched: OK');

assert.throws(() => run("INSERT INTO users(id,email,full_name,role) VALUES('t2','t2@itc.edu.vn','T2','TECHNICIAN')"), /INVALID_ROLE/);
assert.throws(() => run("UPDATE users SET role='TECHNICIAN' WHERE id='adm'"), /INVALID_ROLE/);
run("UPDATE users SET role='STUDENT' WHERE id='adm'");
run("INSERT INTO users(id,email,full_name) VALUES('sv','sv@itc.edu.vn','SV')");
console.log('2. Only ADMIN and STUDENT can be stored: OK');
