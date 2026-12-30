// 메뉴 권한 표와 사이드바: 켠 메뉴는 보이고, 오프표는 잠겨 있고, 저장할 때 표 형식(v)을 같이 보낸다.
// 실행: 저장소 폴더에서 python3 -m http.server 4783 & node tests/menu-permissions.cjs [스크린샷 폴더]   (모의 데이터, 외부 요청은 모두 가로챔)
const assert = require('node:assert/strict'), { chromium } = require('playwright'), out = process.argv[2];
const STAFF = [{ name: '테스트 마케터', team: '마케팅' }, { name: '테스트 간호', team: '간호' }, { name: '차가영', alias: '골져스차', team: '상담' }];
const PERMS = { '테스트 마케터': ['stock', 'overtime', 'offsheet', 'offsheet:dl', 'overtime:dl'], '테스트 간호': ['calls', 'offsheet', 'offsheet:dl', 'overtime:dl'], '차가영': ['offsheet:dl'] };
async function open(b, boot, vp, stale) {
  const c = await b.newContext({ viewport: vp, serviceWorkers: 'block', deviceScaleFactor: 2 }), reqs = [], errors = [];
  await c.addInitScript(d => { localStorage.accessCode = 'fixture'; if (d) localStorage['c:boot'] = d; }, stale && JSON.stringify(stale));
  await c.route('**/*', async r => {
    const u = new URL(r.request().url()); if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return r.continue(); if (u.hostname !== 'script.google.com') return r.abort();
    const q = r.request().method() === 'POST' ? JSON.parse(r.request().postData()) : Object.fromEntries(u.searchParams); reqs.push(q);
    let j = { rows: [], tasks: [], items: [], leaves: [], tags: [], events: [], notices: [], signups: [], accounts: [], members: [], nudges: [], acks: [], holidays: [], sheets: [], leads: [] };
    if (q.action === 'boot') Object.assign(j, { staff: STAFF, deny: [], ro: [], ...boot });
    if (q.action === 'boot' && stale) await new Promise(f => setTimeout(f, 3000));
    if (q.action === 'permsSave') j = { perms: q.perms, permsRo: q.ro, permsV: 2 };
    if (q.action === 'stock') Object.assign(j, { month: '2026-12', mins: {} });
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j), headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto('http://127.0.0.1:4783', { waitUntil: stale ? 'load' : 'networkidle' });
  return { c, p, reqs, errors };
}
(async () => {
  const b = await chromium.launch();
  for (const [deny, seen] of [[[], true], [['stock'], false]]) { // 마케터 계정: 서버가 재고를 열어 주면 사이드바에 보인다
    const { c, p, errors } = await open(b, { me: '테스트 마케터', admin: false, marketer: true, deny }, { width: 1440, height: 1000 });
    assert.equal(await p.locator('.nav [data-view=stock]').isVisible(), seen); assert.deepEqual(errors, []);
    if (seen && out) await p.screenshot({ path: out + '/marketer-stock.png' }); await c.close();
  }
  for (const [name, vp] of [['pc', { width: 1440, height: 1000 }], ['tablet', { width: 820, height: 1100 }], ['phone', { width: 390, height: 844 }]]) {
    const { c, p, reqs, errors } = await open(b, { me: '전성환', admin: true, marketer: true, perms: PERMS, permsRo: {}, permsV: 2, members: STAFF.map(x => x.name) }, vp);
    if (vp.width < 900) await p.locator('#menuBtn').click();
    await p.locator('#sidebar .gear').click(); const nav = p.locator('#settingsHub').getByText('메뉴 권한', { exact: true }).first(); await nav.click();
    const cell = p.locator('.pm-c[data-n="테스트 마케터"][data-k=stock]'); await cell.waitFor();
    assert.match(await cell.getAttribute('aria-label'), /없음/); assert.deepEqual(await p.locator('.pm-c[data-k^=offsheet]').evaluateAll(a => a.map(e => e.dataset.n + e.dataset.k)), ['차가영offsheet', '차가영offsheet:dl']); // 실장님 칸만 열려 있다
    await cell.scrollIntoViewIfNeeded(); await cell.click(); assert.match(await cell.getAttribute('aria-label'), /보기/);
    if (vp.width < 900) { // 좁은 화면: 표 안쪽 스크롤도, 가로로 넘치는 것도 없어야 한다
      const w = await p.locator('.pm-wrap').evaluate(e => ({ x: e.scrollWidth - e.clientWidth, y: e.scrollHeight - e.clientHeight, page: document.documentElement.scrollWidth - innerWidth })); assert.ok(w.x <= 0 && w.y <= 0 && w.page <= 0, JSON.stringify(w));
      const bar = await p.locator('.pm-save').boundingBox(), nav = await p.locator('.bottomnav').boundingBox(); assert.ok(!nav || bar.y + bar.height <= nav.y, '저장 버튼이 아래 메뉴에 가림');
    }
    if (out) await p.screenshot({ path: `${out}/table-${name}.png` });
    if (vp.width < 900) { // iOS 26처럼 화면 영역이 150px 밀린 채 남으면 고정 버튼을 그만큼 되돌리고, 정상으로 돌아오면 원래대로
      const y = async s => (await p.locator(s).boundingBox()).y, at = { nav: await y('.bottomnav'), menu: await y('#menuBtn'), save: await y('.pm-save') };
      const shift = n => p.evaluate(n => { Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, get: () => n }); visualViewport.dispatchEvent(new Event('scroll')); }, n);
      await shift(150); assert.equal(await y('.bottomnav'), at.nav + 150); assert.equal(await y('#menuBtn'), at.menu + 150); assert.equal(await y('.pm-save'), at.save + 150);
      await shift(0); assert.equal(await y('.bottomnav'), at.nav);
      await p.locator('.pm-q').evaluate(e => { e.dataset.same = '1'; }); await p.locator('.pm-q').pressSequentially('간호'); assert.equal(await p.locator('.pm-q').getAttribute('data-same'), '1'); assert.equal(await p.locator('.pm-q').inputValue(), '간호');
      assert.equal(await cell.count(), 0); await p.locator('.pm-q').fill(''); assert.match(await cell.getAttribute('aria-label'), /보기/); // 검색해도 고른 값은 남는다
    }
    await p.locator('.pm-save').click(); await p.getByRole('dialog').getByRole('button', { name: '저장', exact: true }).click(); await p.waitForTimeout(300);
    const s = reqs.find(q => q.action === 'permsSave'); assert.equal(s.v, 2);
    assert.ok(!s.perms['테스트 마케터'].includes('stock') && s.ro['테스트 마케터'].includes('stock')); assert.ok(s.perms['테스트 간호'].includes('calls') && s.perms['테스트 간호'].includes('offsheet') && !s.perms['차가영'].includes('offsheet')); // 다른 사람은 그대로
    assert.deepEqual(errors, []); await c.close();
  }
  { // 지난번 권한이 저장돼 있으면 새 값이 올 때까지 표를 열지 않고, 오면 새 값으로 그린다. 직원 화면도 새로고침하면 켜 준 메뉴가 보인다
    const admin = { me: '전성환', admin: true, marketer: true, permsRo: {}, members: STAFF.map(x => x.name), staff: STAFF, deny: [], ro: [] }, vp = { width: 1440, height: 1000 };
    let t = await open(b, { ...admin, perms: { ...PERMS, '테스트 마케터': [] }, permsV: 2 }, vp, { ...admin, perms: PERMS });
    await t.p.locator('#sidebar .gear').click(); await t.p.locator('#settingsHub').getByText('메뉴 권한', { exact: true }).first().click();
    await t.p.getByText('최신 권한을 불러오는 중이에요').waitFor(); assert.equal(await t.p.locator('.pm-c').count(), 0);
    assert.match(await t.p.locator('.pm-c[data-n="테스트 마케터"][data-k=stock]').getAttribute('aria-label'), /편집/); assert.deepEqual(t.errors, []); await t.c.close();
    t = await open(b, { me: '테스트 마케터', admin: false, deny: [] }, vp, { me: '테스트 마케터', admin: false, staff: STAFF, deny: ['stock'], ro: [] });
    assert.equal(await t.p.locator('.nav [data-view=stock]').isVisible(), false); await t.p.locator('.nav [data-view=stock]').waitFor({ timeout: 8000 }); await t.c.close();
  }
  await b.close(); console.log('PASS');
})().catch(e => { console.error(e); process.exit(1); });
