// 체험단 승인 알림 확인(종 배지·토스트 → 승인 → 선순위 첫 줄, 그대로 두기, 버튼 겹침). 실행: python3 -m http.server 4783 & node tests/trial-approve.cjs [스크린샷 폴더]
const assert = require('assert'), { chromium } = require('playwright');
const TODAY = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), dir = process.argv[2];
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1440, 900], [390, 844]].map(async ([width, height]) => {
    const c = await b.newContext({ viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block', deviceScaleFactor: dir ? 2 : 1 });
    await c.addInitScript(() => { localStorage.accessCode = 'fixture'; });
    const row = (i, text, o) => ({ id: 't' + i, date: TODAY, section: '변동업무', col: 'L', status: 'doing', text, start: '', end: '', origin: 'trial-' + i, order: '', ...o });
    const rows = [row(0, '검수 기존 선순위 업무', { col: '선순위', order: '1' }), row(1, '체험단) 위아컴즈 1300 가상고객A 입술필러'), row(2, '리얼모델) 위아컴즈 1630 가상고객B 온다리프팅 상담 포함'), row(3, '검수 후순위 업무')], calls = [];
    const items = [1, 2].map(i => ({ id: 'T' + i, at: TODAY + 'T00:05:00Z', to: '전성환', from: '체험단', text: rows[i].text, read: '', row: 'trial-' + i, date: TODAY, kind: 'trial' }));
    await c.route('**/*', r => {
      const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return r.continue(); if (u.hostname !== 'script.google.com') return r.abort();
      const q = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : Object.fromEntries(u.searchParams), j = { rows: [], tasks: [], items: [], sent: [], tags: [], deletedTags: [], leaves: [], events: [], notices: [], added: [] };
      if (q.action === 'boot') Object.assign(j, { me: '전성환', admin: true, marketer: true, deny: [], ro: [], perms: {}, members: ['전성환'], cards: {}, sv: 'fixture' });
      if (q.action === 'notifs') j.items = items;
      if (!q.action && q.who === '전성환') j.rows = rows;
      if (q.action === 'trialApprove') { calls.push(!!q.keep); const x = items.find(i => i.id === q.id); x.read = 'now'; if (!q.keep) Object.assign(rows.find(i => i.origin === x.row), { col: '선순위', order: '-1' }); Object.assign(j, { items, moved: !q.keep }); }
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j), headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
    const shot = async s => { if (dir) { await p.waitForTimeout(400); await p.screenshot({ path: `${dir}/${width}-${s}.png` }); } };
    await p.goto('http://127.0.0.1:4783/', { waitUntil: 'networkidle' }); await p.evaluate(() => document.querySelector('[data-view=daily]').click()); await p.waitForSelector('#sec-변동업무');
    assert.equal((await p.locator('#bellBtn .bell-n').textContent()).trim(), '2');
    const toast = p.locator('#appToast', { hasText: '체험단 2건' }); await toast.locator('button').click();
    await p.locator('.bp-trial li').nth(1).waitFor(); await shot('open');
    const bx = await Promise.all((await p.locator('.bp-trial button').all()).map(x => x.boundingBox()));
    bx.forEach((a, i) => { assert(a.height >= 40 && a.x >= 0 && a.x + a.width <= width, '버튼 크기·화면 안');
      bx.slice(i + 1).forEach(q => assert(a.x + a.width <= q.x || q.x + q.width <= a.x || a.y + a.height <= q.y || q.y + q.height <= a.y, '버튼 겹침')); });
    await p.locator('.bp-trial li', { hasText: '가상고객A' }).locator('[data-ok]').click();
    await p.waitForFunction(() => { const t = document.querySelector('#sec-변동업무 .prio-high + *')?.textContent || ''; return t.includes('가상고객A') && t.indexOf('가상고객A') < t.indexOf('기존 선순위'); });
    await p.locator('.bp-trial [data-keep]').click(); await p.locator('.bp-trial').waitFor({ state: 'detached' });
    assert(await p.locator('#bellBtn .bell-n').isHidden()); assert.deepStrictEqual([calls, errs], [[false, true], []]);
    await p.mouse.click(width / 2, height - 5); await p.evaluate(() => document.querySelector('#sec-변동업무').scrollIntoView({ block: 'center' })); await shot('done');
    console.log('ok', width); await c.close();
  }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
