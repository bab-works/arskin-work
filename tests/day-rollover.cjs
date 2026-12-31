// 창을 켜 둔 채 날짜가 바뀌어도 새 업무가 오늘 보고서에 저장되는지. 실행: python3 -m http.server 4783 & node tests/day-rollover.cjs
const assert = require('assert'), { chromium } = require('playwright');
const D1 = '2026-12-30', D2 = '2026-12-31';
(async () => {
  const b = await chromium.launch();
  const open = async () => {
    const c = await b.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' }), sent = [];
    await c.addInitScript(() => { localStorage.accessCode = 'fixture'; });
    await c.route('**/*', r => {
      const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return r.continue(); if (u.hostname !== 'script.google.com') return r.abort();
      const q = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : Object.fromEntries(u.searchParams), j = { rows: [], tasks: [], items: [], tags: [], deletedTags: [], leaves: [], holidays: [] };
      if (q.action === 'boot') Object.assign(j, { me: '전성환', admin: true, marketer: true, deny: [], ro: [], perms: {}, members: ['전성환'], cards: {}, sv: 'fixture' });
      if (q.action === 'upsert') sent.push(...q.rows);
      if (!q.action && q.who === '전성환') j.rows = [...[D1, D2].map(d => ({ id: 't' + d, date: d, section: '변동업무', col: 'L', status: 'doing', text: '업무 ' + d, start: '', end: '' })), ...sent].filter(x => x.date >= q.from && x.date <= q.to);
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j), headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time: new Date(D1 + 'T18:00:00+09:00') });
    await p.goto('http://127.0.0.1:4783/'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-view=daily]').click());
    await p.waitForSelector('[data-id="t' + D1 + '"]');
    return { p, sent, errs, day: () => p.locator('#datestrip .ds-day').innerText().then(s => s.replace(/\s+/g, " ")), morning: async () => { await p.clock.setSystemTime(new Date(D2 + 'T09:07:00+09:00')); await p.evaluate(() => dispatchEvent(new Event('focus'))); await p.waitForTimeout(600); } };
  };
  const add = '#sec-변동업무 .add input';
  { // 1) 빈 입력칸에 커서가 있어도 넘어가고, 새 업무는 오늘 날짜로
    const t = await open(); await t.p.locator(add).first().focus(); await t.morning();
    assert.match(await t.day(), /오늘 12\.31/); await t.p.waitForSelector('[data-id="t' + D2 + '"]');
    await t.p.locator(add).first().fill('월말 광고 셋팅'); await t.p.keyboard.press('Enter'); await t.p.waitForTimeout(300);
    assert.deepStrictEqual(t.sent.map(r => r.date), [D2]); assert.deepStrictEqual(t.errs, []); console.log('ok 새 업무는 오늘로');
  }
  { // 2) 쓰던 글은 지우지 않고, 넣으면 오늘 날짜로 저장된 뒤 화면도 넘어감
    const t = await open(); await t.p.locator(add).first().fill('쓰던 글'); await t.morning();
    assert.strictEqual(await t.p.locator(add).first().inputValue(), '쓰던 글');
    await t.p.keyboard.press('Enter'); await t.p.waitForTimeout(300); assert.deepStrictEqual(t.sent.map(r => r.date), [D2]);
    await t.p.clock.runFor(16000); await t.p.waitForTimeout(600);
    assert.match(await t.day(), /오늘 12\.31/); assert(await t.p.getByText('쓰던 글').first().isVisible()); assert.deepStrictEqual(t.errs, []); console.log('ok 쓰던 글 유지');
  }
  { // 3) 일부러 지난 날짜를 보고 있으면 그대로
    const t = await open(); await t.p.locator('#datestrip .ds-prev').click(); await t.morning();
    assert.match(await t.day(), /12\.29/); assert.deepStrictEqual(t.errs, []); console.log('ok 지난 날짜 유지');
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
