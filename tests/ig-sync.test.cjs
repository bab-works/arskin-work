// 인스타 수집: 새로고침 즉시 반영, 기존 글은 숫자만 갱신, 토큰 자동 연장
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');

function sheet(rows) { // rows[0] = 4행의 B:H
  const at = (r, c, h, w) => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => (rows[r - 4 + i] || [])[c - 2 + j] ?? ''));
  return { rows, getLastRow: () => rows.length + 3, getMaxRows: () => 1000, insertRowsAfter() {},
    getRange: (r, c, h = 1, w = 1) => ({ getValues: () => at(r, c, h, w), setValues: v => v.forEach((line, i) => { const row = rows[r - 4 + i] ||= Array(7).fill(''); line.forEach((x, j) => { row[c - 2 + j] = x; }); }) }) };
}
function tab() { // 1행부터 쓰는 일반 탭(밥즈작업요청)
  const rows = [];
  return { rows, appendRow: r => rows.push([...r]), getLastRow: () => rows.length, setFrozenRows() {}, hideSheet() {},
    getRange: (r, c, h = 1, w = 1) => ({ getDisplayValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => String((rows[r - 1 + i] || [])[c - 1 + j] ?? ''))),
      setValue: v => { (rows[r - 1] ||= [])[c - 1] = v; } }) };
}
function load(props, sheets, answer) {
  const store = { ...props }, calls = [];
  const reply = q => { const a = answer(q.url, (q.headers || {}).Authorization); calls.push(q.url); return { getResponseCode: () => a.error ? 400 : 200, getContentText: () => JSON.stringify(a) }; };
  const lock = { waitLock() {}, tryLock: () => true, releaseLock() {} };
  const ctx = { console: { warn() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => store[k] ?? null, setProperty: (k, v) => { store[k] = v; }, getProperties: () => ({ ...store }) }) },
    LockService: { getScriptLock: () => lock, getUserLock: () => lock }, CacheService: { getScriptCache: () => ({ remove() {} }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => sheets[n] = tab() }), flush() {} },
    UrlFetchApp: { fetch: (url, o) => reply({ ...o, url }), fetchAll: l => l.map(reply) },
    Utilities: { getUuid: () => 'uuid-1234', formatDate: (d, tz, fmt) => { const k = new Date(d.getTime() + 9 * 36e5), z = x => String(x).padStart(2, '0');
      return fmt && fmt.includes('HH') ? `${k.getUTCFullYear()}-${z(k.getUTCMonth() + 1)}-${z(k.getUTCDate())} ${z(k.getUTCHours())}:${z(k.getUTCMinutes())}:${z(k.getUTCSeconds())}` : `${k.getUTCFullYear()}. ${k.getUTCMonth() + 1}. ${k.getUTCDate()}`; } } };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { ctx, store, calls };
}
const now = new Date().toISOString().replace(/\.\d+Z/, '+0000'), old = '2025-01-01T00:00:00+0000';
const media = [
  { id: '1', caption: '새 글', permalink: 'https://www.instagram.com/reel/NEWNEW/', timestamp: now, like_count: 3, comments_count: 1 },
  { id: '2', caption: '바뀐 캡션', permalink: 'https://www.instagram.com/reel/OLDOLD/', timestamp: now, like_count: 9, comments_count: 2 },
  { id: '3', caption: '예전 글', permalink: 'https://www.instagram.com/p/ANCIENT/', timestamp: old, like_count: 1, comments_count: 0 }];
const bad = { error: { code: 190 } };

test('새 글은 추가, 있는 글은 숫자만, 만료된 계정은 다른 계정을 막지 않음', () => {
  const figo = sheet([[1, '2026. 12. 1', '[@figo_seoul] 사람이 고친 제목', 'https://www.instagram.com/p/OLDOLD/', 1, 50, 0]]);
  const { ctx } = load({ IG_ACCESS_TOKEN_ARSKIN: 'dead', IG_ACCESS_TOKEN_FIGO: 'live' }, { Figo: figo }, (url, auth) => auth === 'Bearer dead' ? bad
    : url.includes('/me?') ? { username: 'figo_seoul' } : url.includes('/me/media') ? { data: media } : url.includes('/1/insights') ? { data: [{ values: [{ value: 77 }] }] } : bad);
  const r = ctx.instagramSync_(true);
  assert.deepEqual([...r.accounts].filter(a => !a.ok).map(a => a.account), ['dr.hongzz', 'dr.hongzz_global', 'arskin_hongdae']); // 읽히지 않은 계정 이름
  assert.equal(r.accounts.find(a => a.ok).added, 1);
  assert.deepEqual(figo.rows[0], [1, '2026. 12. 1', '[@figo_seoul] 사람이 고친 제목', 'https://www.instagram.com/p/OLDOLD/', 9, 50, 2]);
  assert.equal(figo.rows.length, 2);
  assert.equal(figo.rows[1][0], 2); assert.equal(figo.rows[1][2], '[@figo_seoul] 새 글'); assert.deepEqual(figo.rows[1].slice(4), [3, 77, 1]);
  ctx.instagramSync_(true); assert.equal(figo.rows.length, 2); // 다시 눌러도 중복 없음
});
test('화면을 열 때(peek)는 Instagram 을 부르지 않음', () => {
  const { ctx, calls } = load({ IG_ACCESS_TOKEN: 'live' }, {}, () => bad);
  assert.equal(ctx.instagramSync_(false, true).configured, true); assert.equal(calls.length, 0);
});
test('토큰 연장: 새 토큰으로 바꾸고 7일 안에는 다시 하지 않음, 실패하면 원래 값 유지', () => {
  const { ctx, store, calls } = load({ IG_ACCESS_TOKEN: 'good-1234567890', IG_ACCESS_TOKEN_FIGO: 'dead-0987654321' }, {}, url => url.includes('good-1234567890') ? { access_token: 'renewed-token', expires_in: 5184000 } : bad);
  ctx.igRenew_(); assert.equal(store.IG_ACCESS_TOKEN, 'renewed-token'); assert.equal(store.IG_ACCESS_TOKEN_FIGO, 'dead-0987654321');
  ctx.igRenew_(); assert.equal(calls.length, 2);
  store.IG_ACCESS_TOKEN_FIGO = 'good-1234567890'; ctx.igRenew_(); assert.equal(store.IG_ACCESS_TOKEN_FIGO, 'renewed-token'); // 새로 넣으면 바로 연장
});

test('링크 키: 계정명 포함·공유 주소도 같은 코드로', () => {
  const { ctx } = load({}, {}, () => bad);
  const k = ctx.instagramLinkKey_;
  assert.equal(k('https://www.instagram.com/reel/ABC123/?igsh=x'), 'ABC123');
  assert.equal(k('https://www.instagram.com/dr.hongzz/reel/ABC123/'), 'ABC123');
  assert.equal(k('https://www.instagram.com/dr.hongzz/p/ABC123/'), 'ABC123');
  assert.equal(k('https://www.instagram.com/share/reel/ABC123'), 'ABC123');
  assert.equal(k('https://www.instagram.com/share/XYZ789/'), 'XYZ789');
});

test('경합: 쓰기 직전 다른 수집기가 넣은 글은 중복 추가하지 않음', () => {
  const rows = [[1, '2026. 12. 1', '기존', 'https://www.instagram.com/p/OLDOLD/', 1, 50, 0]];
  const sh = sheet(rows);
  const orig = sh.getRange; let scans = 0;
  sh.getRange = (r, c, h, w) => { const g = orig(r, c, h, w);
    return { ...g, getValues: () => { const v = g.getValues(); if (++scans === 1) rows.push([2, '2026. 12. 29', '다른 수집기가 넣음', 'https://www.instagram.com/dr.hongzz/reel/NEWNEW/', 1, 1, 0]); return v; } }; };
  const { ctx } = load({}, {}, () => bad);
  const added = ctx.instagramMerge_(sh, [{ permalink: 'https://www.instagram.com/reel/NEWNEW/', timestamp: now, caption: '새 글', like_count: 3, views: 77, comments_count: 1 }], 'figo_seoul');
  assert.equal(added, 0); assert.equal(rows.length, 2);
  assert.deepEqual(rows[1].slice(4), [3, 77, 1]); // 숫자만 최신으로
});

test('Supabase 키가 없어도 sbResync 가 토큰 연장을 돌림', () => {
  const { ctx, store } = load({ IG_ACCESS_TOKEN: 'old-token-123456', IG_LAST_SYNC_MS: String(Date.now()) }, {}, url =>
    url.includes('refresh_access_token') ? { access_token: 'renewed-token', expires_in: 5184000 } : bad);
  ctx.sbResync();
  assert.equal(store.IG_ACCESS_TOKEN, 'renewed-token');
});

test('수동 새로고침 수집(syncInstagramNow)도 연장 먼저 확인', () => {
  const figo = sheet([]);
  const { ctx, store } = load({ IG_ACCESS_TOKEN_FIGO: 'old-token-123456' }, { Figo: figo }, (url, auth) =>
    url.includes('refresh_access_token') ? { access_token: 'renewed-token', expires_in: 5184000 }
    : auth === 'Bearer renewed-token' && url.includes('/me?') ? { username: 'figo_seoul' }
    : auth === 'Bearer renewed-token' ? { data: [] } : bad);
  const r = ctx.syncInstagramNow();
  assert.equal(store.IG_ACCESS_TOKEN_FIGO, 'renewed-token');
  assert.equal(r.accounts.find(a => a.account === 'figo_seoul').ok, true);
});

test('밥즈 작업 요청: 대기 중이면 쌓지 않고 갱신, API로 조회·처리 표시', () => {
  const sheets = {};
  const { ctx } = load({ AUTOMATION_KEYS: JSON.stringify({ k1: '전성환' }) }, sheets, () => bad);
  const a = ctx.babzRequest_('새로고침', '전성환');
  const b = ctx.babzRequest_('새로고침', '박선희');
  assert.equal(a.status, '대기'); assert.equal(b.id, a.id); assert.equal(b.renewed, true);
  const list = ctx.babzRequests_({ key: 'k1', op: 'list' });
  assert.equal(list.requests.length, 1); assert.equal(list.requests[0].who, '박선희');
  assert.throws(() => ctx.babzRequests_({ key: 'wrong', op: 'list' }), /unauthorized/);
  const done = ctx.babzRequests_({ key: 'k1', op: 'done', id: a.id, note: '처리함' });
  assert.equal(done.status, '처리됨');
  assert.equal(ctx.babzRequests_({ key: 'k1', op: 'list' }).requests.length, 0);
  const c = ctx.babzRequest_('새로고침', '전성환'); // 처리 뒤에는 새 요청
  assert.notEqual(c.id, a.id); assert.equal(c.renewed, false);
});
