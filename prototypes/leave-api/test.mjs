import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {connect,serve} from './server.mjs';

test('DB commit, request retries, duplicate dates, cancel, durable receipt and outbox', async () => {
 const path=await mkdtemp(join(tmpdir(),'leave-api-test-'));
 let db, server;
 try {
  db=await connect(path);
  const token='test-only-token';
  server=serve(db,token);server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const headers={origin,authorization:'Bearer '+token,'content-type':'application/json'};
  const body={key:randomUUID(),op:'add',employee:'demo-1',day:'2027-01-05',kind:'연차',memo:''};
  const post=async(b,h=headers)=>{const r=await fetch(origin+'/leave',{method:'POST',headers:h,body:JSON.stringify(b)});return [r.status,await r.json()];};
  assert.equal((await post(body,{...headers,origin:'http://invalid.example'}))[0],403);
  assert.equal((await post({...body,day:'2027-02-31'}))[0],400);
  assert.equal((await post({...body,employee:'someone'}))[0],400);
  const [a,replay]=await Promise.all([post(body),post(body)]);
  assert.equal(a[0],200); assert.deepEqual(replay,a);
  assert.deepEqual(await post({...body,memo:'changed'}),[409,{status:'key_conflict'}]);
  assert.deepEqual(await post({...body,key:randomUUID(),kind:'오전 반차'}),[409,{status:'occupied'}]);
  const day2={...body,key:randomUUID(),day:'2027-01-06',kind:'오후 반차'};
  const competing=await Promise.all([post(day2),post({...day2,key:randomUUID(),kind:'오전 반차'})]);
  assert.deepEqual(competing.map(r=>r[0]).sort(),[200,409]);
  const cancel={...body,key:randomUUID(),op:'cancel'};
  assert.equal((await post(cancel))[0],200);
  assert.equal((await post(cancel))[0],200);
  assert.deepEqual(await post({...cancel,key:randomUUID()}),[409,{status:'not_found'}]);
  await new Promise(resolve=>server.close(resolve));server=null;
  await db.close();db=await connect(path);
  assert.deepEqual((await db.query('select operation from leave_event order by id')).rows.map(r=>r.operation), ['add','add','cancel']);
  assert.deepEqual((await db.query('select day::text from leave_day')).rows.map(r=>r.day), ['2027-01-06']);
 }finally{
   if(server)await new Promise(resolve=>server.close(resolve));
   if(db)await db.close();
   await rm(path,{recursive:true,force:true});
 }
});
