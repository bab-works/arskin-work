// 광고 콜 DB 신규 알림: 첫 실행은 기록만, 새 DB는 데스크 4명에게 한 번만, 탭·행이 바뀌어도 다시 안 알림, 고객 정보는 알림·기록에 없음
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), crypto = require('node:crypto');
function load() {
  const c = { console, CacheService: { getScriptCache: () => ({ remove() {} }) }, Utilities: { DigestAlgorithm: {}, formatDate: () => '2026-12-30', computeDigest: (a, s) => crypto.createHash('sha256').update(s).digest(), base64EncodeWebSafe: b => b.toString('base64url') } };
  vm.createContext(c); vm.runInContext(fs.readFileSync('apps-script/Code.gs', 'utf8'), c);
  const seen = [['머리글']], ns = [], db = { leads: [], camps: [{ src: 'S1' }] }, rt = []; let max = 3;
  c.callSeenSheet_ = () => ({ getLastRow: () => seen.length, getMaxRows: () => max, insertRowsAfter: (r, n) => { max += n; },
    getRange: (r, col, n) => ({ getDisplayValues: () => seen.slice(r - 1, r - 1 + n), setValues: v => { assert(r - 1 + n <= max, '시트 줄 수 초과'); seen.push(...v); } }) });
  c.notifSheet_ = () => ({ appendRow: r => ns.push(r) }); c.callRead_ = () => db; c.rtSend_ = p => rt.push(p.a);
  c.staffList_ = () => [{ name: '차가영', alias: '골져스차' }, { name: '이미영', alias: '이묭' }, { name: '장혜린', alias: '혜롱' }, { name: '문다솜', alias: '' }, { name: '박선희', alias: '써니' }];
  c.memberNames_ = () => ['골져스차', '이묭', '장혜린', '문다솜', '박선희', '원장님'];
  return { c, seen, ns, db, rt };
}
const lead = (i, o) => ({ src: 'S1', tab: '12월', camp: '이벤트A', r: 10 + i, at: `12/${i} 9:00`, name: '가상고객' + i, phone: '010-0000-000' + i, ...o });
test('기존 DB는 알리지 않고, 새 DB만 데스크 4명에게 한 번', () => {
  const { c, seen, ns, db, rt } = load();
  db.leads = [lead(1), lead(2)]; c.callWatch(); assert.equal(ns.length, 0);
  db.leads.push(lead(3), lead(4, { camp: '이벤트B' }), lead(5, { phone: '' })); assert.equal(c.callWatch(), 2);
  assert.deepEqual(ns.map(r => r[2]), ['골져스차', '이묭', '장혜린', '문다솜']); assert.deepEqual(rt, ['callsNew']);
  assert.equal(ns[0][4], '신규 DB 2건 · 이벤트A 1건, 이벤트B 1건'); assert.equal(ns[0][8], 'calls');
  assert(!/가상고객|0000/.test(JSON.stringify([ns, seen])));
  db.leads = db.leads.map(l => ({ ...l, tab: '1월', r: l.r + 50 })); assert.equal(c.callWatch(), 0); assert.equal(ns.length, 4);
});
test('새로 연결한 시트는 첫 확인 때 기록만, 알림 실패는 다음에 다시', () => {
  const { c, ns, db } = load(); c.callWatch();
  db.camps.push({ src: 'S2' }); db.leads = [lead(1, { src: 'S2' })]; assert.equal(c.callWatch(), 0);
  db.leads.push(lead(2)); const ok = c.notifSheet_; c.notifSheet_ = () => { throw Error('잠김'); }; assert.throws(() => c.callWatch());
  c.notifSheet_ = ok; assert.equal(c.callWatch(), 1); assert.equal(ns.length, 4);
});
