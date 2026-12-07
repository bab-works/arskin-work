const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('../data-cache.js');

test('identical reads share one promise, cache returns independent snapshots and expires', async () => {
  let time = 100, count = 0;
  const c = create(() => 'fixture-a', { now: () => time });
  const load = async () => ({ rows: [{ status: ++count }] });
  const x = await Promise.all([
    c.get('report', { from:'a', to:'b' }, load, { ttl:20 }),
    c.get('report', { to:'b', from:'a' }, load, { ttl:20 })
  ]);
  x[0].rows[0].status = 9;
  assert.equal(x[1].rows[0].status, 1);
  assert.equal((await c.get('report', { from:'a', to:'b' }, load, { ttl:20 })).rows[0].status, 1);
  time = 121;
  assert.equal((await c.get('report', { from:'a', to:'b' }, load, { ttl:20 })).rows[0].status, 2);
});

test('account change or write invalidation aborts work and never reuses earlier data', async () => {
  let account = 'a', release;
  const c = create(() => account);
  const pending = c.get('rows:a', {}, () => new Promise(r => { release = r; }), { ttl: 10000 });
  await Promise.resolve();
  account = 'b';
  assert.equal(await c.get('rows:a', {}, async () => 'B', { ttl:10000 }), 'B');
  release('A');
  await assert.rejects(pending, { name:'AbortError' });
  c.invalidate('rows:a');
  assert.equal(await c.get('rows:a', {}, async () => 'new'), 'new');
  c.clear();
  assert.equal(await c.get('rows:a', {}, async () => 'logout'), 'logout');
});

test('errors are not cached; manual refresh bypasses the TTL', async () => {
  const c = create(() => 'fixture');
  const opts = { ttl:10000 };
  await assert.rejects(c.get('one', {}, async () => { throw Error('offline'); }, opts), /offline/);
  assert.equal(await c.get('one', {}, async () => 1, opts), 1);
  assert.equal(await c.get('one', {}, async () => 2, { ...opts, force:true }), 2);
});
