// 체험단 승인 알림: 알림은 업무당 한 번, 승인하면 이월된 최신 사본이 선순위 맨 위로, 「모두 읽음」에는 남는다.
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
function load(rows, notifs) {
  const c = { console, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, Utilities: { formatDate: () => '2026-12-30' } };
  vm.createContext(c); vm.runInContext(fs.readFileSync('apps-script/Code.gs', 'utf8'), c);
  const saved = [], sheet = { getLastRow: () => notifs.length + 1, appendRow: r => notifs.push(r),
    getRange: (r, col, n = 1, w = 1) => ({ getDisplayValues: () => notifs.slice(r - 2, r - 2 + n).map(x => x.slice(col - 1, col - 1 + w)), setValue: v => { notifs[r - 2][col - 1] = v; } }) };
  c.notifSheet_ = () => sheet; c.listRows = (who, from, to) => rows.filter(r => r.date >= from && r.date <= to); c.upsertRow = (who, o) => saved.push({ ...o });
  return { c, saved };
}
const row = o => ({ section: '변동업무', col: 'L', status: 'doing', text: '체험단) A', order: '', ...o });
const notif = (id, origin, date) => [id, 't', '전성환', '체험단', '체험단) A', '', origin, date, 'trial'];

test('알림은 업무당 한 번, 선순위·완료 업무는 제외', () => {
  const ns = [], items = ['o1', 'o2', 'o3'].map(origin => ({ origin })), rows = [row({ origin: 'o1' }), row({ origin: 'o2', col: '선순위' }), row({ origin: 'o3', status: 'done' }), row({ origin: 'mine' })];
  const { c } = load(rows, ns);
  c.trialNotify_('2026-12-30', items, rows); c.trialNotify_('2026-12-30', items, rows);
  assert.equal(ns.length, 1); assert.equal(ns[0][6], 'o1'); assert.equal(ns[0][8], 'trial');
});
test('승인: 최신 사본을 선순위 맨 위로, 두 번 눌러도 한 번만', () => {
  const ns = [notif('T1', 'o1', '2026-12-29')];
  const { c, saved } = load([row({ id: 'a', origin: 'o1', date: '2026-12-29' }), row({ id: 'b', origin: 'o1', date: '2026-12-30' }), row({ id: 'p', origin: 'p', date: '2026-12-30', col: '선순위', order: '1' })], ns);
  assert.throws(() => c.trialApprove_('박선희', { id: 'T1' }), /찾지 못/);
  assert.equal(c.trialApprove_('전성환', { id: 'T1' }).moved, true);
  assert.equal(saved.length, 1); assert.equal(saved[0].id, 'b'); assert.equal(saved[0].col, '선순위'); assert.equal(saved[0].order, '-1');
  assert.ok(ns[0][5]); assert.equal(c.trialApprove_('전성환', { id: 'T1' }).moved, false); assert.equal(saved.length, 1);
});
test('그대로 두기·끝난 업무는 옮기지 않고 알림만 정리, 모두 읽음에는 남음', () => {
  const ns = [notif('T1', 'o1', '2026-12-30'), notif('T2', 'o2', '2026-12-30')];
  const { c, saved } = load([row({ id: 'a', origin: 'o1', date: '2026-12-30' }), row({ id: 'b', origin: 'o2', date: '2026-12-30', status: 'done' })], ns);
  c.notifRead_('전성환', { all: true }); assert.equal(ns[0][5], '');
  assert.equal(c.trialApprove_('전성환', { id: 'T1', keep: true }).moved, false);
  assert.equal(c.trialApprove_('전성환', { id: 'T2' }).moved, false);
  assert.equal(saved.length, 0); assert.ok(ns[0][5] && ns[1][5]);
});
test('모든 대행사 예약을 같은 흐름으로: 종류 이름, 예약 아닌 시트 제외, 손으로 적은 같은 이름 제외, 한 시트 실패해도 계속', () => {
  const d = '2026-12-30', ns = [], written = [], ev = o => ({ agency: '레드그레이', sheet: 'red-sheet', tab: '현황', r: 5, date: d, time: '15:30', name: '가상인플', proc: '귀필러', kind: '인플+모델', ...o });
  const { c } = load([row({ id: 'h', origin: 'h', date: d, created: d, text: '체험단) 메디힌트 직접입력' })], ns);
  c.trialSheets_ = () => []; c.trashSheet_ = () => ({ getLastRow: () => 1 }); c.sbUp_ = () => {};
  c.monthSheet = () => ({ getLastRow: () => 1, getRange: () => ({ setValues: v => written.push(...v) }) });
  c.trialItems_ = () => { throw Error('닫힌 시트'); }; c.console = { error() {} };
  c.trialEvents_ = () => [ev(), ev({ r: 6, date: '2027-01-06' }), ev({ sheet: c.TRIAL_SS_ID }), ev({ sheet: c.TRIAL_NOT_VISIT[0] }), ev({ agency: '메디힌트', sheet: 'medi-sheet', kind: '', time: '', name: '가상고객', proc: '온다' }), ev({ agency: '메디힌트', sheet: 'medi-sheet', r: 9, kind: '', name: '직접입력' })];
  const add = c.trialSync_(d).added;
  assert.deepEqual([...add.map(r => r.section + '|' + r.text)], ['변동업무|인플루언서) 레드그레이 1530 가상인플 귀필러', '변동업무|체험단) 메디힌트 가상고객 온다', '타임라인|인플루언서) 레드그레이 1530 가상인플 귀필러']);
  assert.equal(ns.length, 2); assert.equal(written.length, 3);
});
