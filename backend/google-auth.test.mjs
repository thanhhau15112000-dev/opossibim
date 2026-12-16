import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import express from 'express';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { googleAuth } from './dist/googleAuth.js';

const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...await exportJWK(publicKey), kid:'local-test', alg:'RS256' };
const db = new DatabaseSync(':memory:');
for (const file of readdirSync('d1').sort()) db.exec(readFileSync('d1/'+file,'utf8'));
const d1 = {
  prepare(sql) {
    const statement = db.prepare(sql);
    return { bind(...args) {return {
      run:()=>({meta:statement.run(...args)}), first:()=>statement.get(...args),
    }}};
  },
  batch: list => list.map(q=>q.run()),
};
const app = express();
app.use(express.json());
const origin = 'https://test.invalid';
googleAuth(app,d1,'client',origin);
app.get('/api/auth/me',(_,res)=>res.json(res.locals.user));
const server = app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const request = (path, cookie='', data, source=origin) => originalFetch(
  'http://127.0.0.1:'+server.address().port+'/api/auth/'+path,
  {method:data?'POST':'GET',headers:{cookie,origin:source,'Content-Type':'application/json'},body:JSON.stringify(data)});
const originalFetch=globalThis.fetch;
globalThis.fetch = async url=>{
  assert.equal(String(url),'https://www.googleapis.com/oauth2/v3/certs');
  return Response.json({keys:[jwk]});
};
const getCookie=r=>r.headers.getSetCookie().at(-1).split(';')[0];
async function login(sub,email,claims={}) {
  const challenge=await request('google');
  const {nonce}=await challenge.json();
  const credential=await new SignJWT({sub,email,nonce,email_verified:true,...claims})
    .setProtectedHeader({alg:'RS256',kid:'local-test'}).setIssuedAt().setExpirationTime('3m')
    .setAudience('client').setIssuer('https://accounts.google.com').sign(privateKey);
  return request('google',getCookie(challenge),{credential});
}
try {
  assert.equal((await request('me')).status,401);
  assert.equal((await request('google','',{},'https://other.invalid')).status,403);
  assert.equal((await login('x','x@gmail.com',{nonce:'wrong'})).status,401);
  assert.equal((await login('x','x@gmail.com',{email_verified:false})).status,401);
  for(const role of ['ADMIN','TECHNICIAN','STUDENT']) {
    const email=role.toLowerCase()+'@gmail.com';
    if(role!=='STUDENT')db.prepare('INSERT INTO users(id,email,full_name,role) VALUES(?,?,?,?)').run(role,email,role,role);
    const auth=await login(role,email);
    assert.equal(auth.status,204);
    const cookie=getCookie(auth);
    assert.equal((await (await request('me',cookie)).json()).role,role);
    assert.equal((await login(role+'2',email)).status,403);
    db.prepare('UPDATE users SET is_active=0 WHERE email=?').run(email);
    assert.equal((await request('me',cookie)).status,403);
    db.prepare('UPDATE users SET is_active=1 WHERE email=?').run(email);
    assert.equal((await request('logout',cookie,{})).status,204);
    assert.equal((await request('me',cookie)).status,401);
    console.log(role,'OK');
  }
} finally {server.close();globalThis.fetch=originalFetch;}
