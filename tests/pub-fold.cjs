// 이번 주 발행 접기 확인. 실행: python3 -m http.server 4783 & node tests/pub-fold.cjs [스크린샷 폴더]
const assert = require('assert'), { chromium } = require('playwright');
const TODAY = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), [y, m, d] = TODAY.split('-').map(Number), dir = process.argv[2];
(async () => {
  const b = await chromium.launch();
  for (const [name, width] of [['pc', 1440], ['mobile', 390]]) {
    const c = await b.newContext({ viewport: { width, height: 1000 }, serviceWorkers: 'block', deviceScaleFactor: dir ? 2 : 1 });
    await c.addInitScript(() => { localStorage.accessCode = 'fixture'; });
    await c.route('**/*', r => {
      const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return r.continue(); if (u.hostname !== 'script.google.com') return r.abort();
      const q = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : Object.fromEntries(u.searchParams), j = { rows: [], tasks: [], items: [], tags: [], deletedTags: [], leaves: [] };
      if (q.action === 'boot') Object.assign(j, { me: '전성환', admin: true, marketer: true, deny: [], ro: [], perms: {}, members: ['전성환'], cards: {}, sv: 'fixture' });
      if (q.action === 'content') Object.assign(j, { hongzz: [[`${y}. ${m}. ${d}`, '검수용 발행 글', 'https://example.com/1']], arskin: [[`${y}. ${m}. ${d}`, '검수용 발행 글 둘', 'https://example.com/2']] });
      if (q.action === 'calendar') j.grid = [[], [], ['', `${m}월`], ['', String(d)], ['', '검수용 예정']];
      if (!q.action || q.action === 'generate') j.rows = [{ id: 't1' + (q.who || ''), date: TODAY, section: '변동업무', col: 'L', status: 'todo', text: '가상 업무', start: '', end: '' }];
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j), headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    const open = async () => { await p.goto('http://127.0.0.1:4783/', { waitUntil: 'networkidle' }); await p.evaluate(() => document.querySelector('[data-view=daily]').click()); await p.waitForSelector('#sec-pub .week-pub', { state: 'attached' }); await p.waitForTimeout(800); };
    const shown = () => p.locator('#sec-pub .week-pub').isVisible(), shot = async s => { if (dir) { await p.locator('#sec-pub').scrollIntoViewIfNeeded(); await p.locator('.card-col[data-c=R]').screenshot({ path: `${dir}/${name}-${s}.png` }); } };
    await open(); assert(await shown(), '처음엔 펼침'); await shot('open');
    const t = p.locator('#sec-pub .sec-toggle'); assert((await t.boundingBox()).height >= 40);
    await t.click(); assert(!await shown(), '접힘'); await shot('folded');
    await open(); assert(!await shown(), '새로고침 후에도 접힘');
    await p.evaluate(() => dispatchEvent(new Event('beforeprint'))); assert(await shown(), '인쇄 땐 펼침');
    await p.evaluate(() => dispatchEvent(new Event('afterprint'))); assert(!await shown(), '인쇄 후 다시 접힘');
    await p.evaluate(() => [...document.querySelectorAll('#report button')].find(x => x.textContent === '이번 주 발행').click()); assert(await shown(), '위쪽 바로가기로 펼침');
    assert.deepStrictEqual(errs, []); console.log('ok', name); await c.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
