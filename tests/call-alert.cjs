// 신규 DB 알림 화면 확인(토스트 → 광고 콜 DB, 종 목록 → 광고 콜 DB, PC 알림). 실행: python3 -m http.server 4783 & node tests/call-alert.cjs [스크린샷 폴더]
const assert = require('assert'), { chromium } = require('playwright'), dir = process.argv[2];
(async () => {
  const b = await chromium.launch();
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const c = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block', deviceScaleFactor: dir ? 2 : 1 });
    await c.addInitScript(() => { localStorage.accessCode = 'fixture'; window.pc = []; window.Notification = class { constructor(t, o) { pc.push(o.body); } static permission = 'granted'; static requestPermission() { return Promise.resolve('granted'); } }; });
    const n = i => ({ id: 'C' + i, at: new Date().toISOString(), to: '문다솜', from: '광고 콜 DB', text: `신규 DB ${i}건 · 이벤트A ${i}건`, read: '', row: '', date: '', kind: 'calls' }), items = [n(1)], read = [];
    await c.route('**/*', r => {
      const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return r.continue(); if (u.hostname !== 'script.google.com') return r.abort();
      const q = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : Object.fromEntries(u.searchParams), j = { rows: [], tasks: [], items: [], sent: [], tags: [], deletedTags: [], leaves: [], events: [], notices: [], added: [] };
      if (q.action === 'boot') Object.assign(j, { me: '문다솜', admin: false, marketer: false, deny: [], ro: [], members: [], cards: {}, sv: 'fixture', staff: [{ name: '문다솜', team: '코디' }] });
      if (q.action === 'notifRead') { read.push(...q.ids); items.forEach(x => { if (q.ids.includes(x.id)) x.read = 'now'; }); }
      if (/^notif/.test(q.action)) j.items = items;
      if (q.action === 'calls') Object.assign(j, { leads: [], camps: [], edit: {} });
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j), headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://127.0.0.1:4783/', { waitUntil: 'networkidle' });
    const toast = p.locator('#appToast', { hasText: '신규 DB 1건' }); await toast.waitFor(); if (dir) { await p.waitForTimeout(400); await p.screenshot({ path: `${dir}/${width}.png` }); }
    assert.equal((await p.locator('#bellBtn .bell-n').textContent()).trim(), '1');
    await toast.locator('button').click(); await p.locator('#viewCalls:not(.hidden)').waitFor(); await p.waitForFunction(() => document.querySelector('#bellBtn .bell-n').hidden);
    items.unshift(n(2)); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForFunction(() => pc.length === 2);
    await p.evaluate(() => document.querySelector('[data-view=notice]')?.click()); await p.locator('#bellBtn').click(); await p.locator('.bp-list li.unread').click();
    await p.locator('#viewCalls:not(.hidden)').waitFor(); await p.waitForFunction(() => document.querySelector('#bellBtn .bell-n').hidden && !document.querySelector('.bell-pop'));
    assert.deepStrictEqual([read, errs], [['C1', 'C2'], []]); console.log('ok', width); await c.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
