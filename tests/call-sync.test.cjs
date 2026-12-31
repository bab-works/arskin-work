// 광고 콜 DB 자동 옮기기: 접수 id 가 없는 줄만 마지막으로 쓴 줄 아래에 덧붙이고, 손으로 적은 줄은 그대로
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
function sheet(name, rows) {
  const grid = rows.map(r => r.slice()), width = () => Math.max(...grid.map(r => r.length));
  const range = (r, c, n = 1, w = 1) => {
    const read = () => Array.from({ length: n }, (_, i) => Array.from({ length: w }, (_, j) => String(grid[r - 1 + i]?.[c - 1 + j] ?? '')));
    const api = { getDisplayValues: read, getDisplayValue: () => read()[0][0], setNumberFormat: () => api,
      setValues: v => { v.forEach((row, i) => row.forEach((x, j) => { while (grid.length < r + i) grid.push([]); grid[r - 1 + i][c - 1 + j] = x; })); return api; } };
    return api;
  };
  return { grid, getName: () => name, isSheetHidden: () => false, getLastRow: () => grid.length, getLastColumn: width, getMaxRows: () => 320, insertRowsAfter() {},
    getRange: range, getDataRange: () => ({ getValues: () => grid }) };
}
function load() {
  const c = { console, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, SpreadsheetApp: { flush() {} },
    Utilities: { formatDate: (d) => new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ') } };
  vm.createContext(c); vm.runInContext(fs.readFileSync('apps-script/Code.gs', 'utf8'), c);
  return c;
}
const HEAD = ['', '접수 id', '이벤트', '문의일시', '이름', '연락처', '희망 시기', '확인', '희망 시술', '1차 상태', '1차 비고', '2차 상태', '2차 비고', '예약 일정', '전환'];
const RAW = ['id', 'created_time', 'form_name', '방문_희망_시기는_언제인가요?', 'full_name', 'phone_number'];
const raw = (id, at, form, name, tel) => [id, at, form, '1주일_이내', name, tel];

test('원본 접수를 이벤트별로 옮기고 손으로 적은 줄과 기존 줄은 건드리지 않는다', () => {
  const c = load();
  const db = sheet('1월 DB 관리 · 팔자피자89·입술필러20', [['', '제목'], HEAD, ['', '수기-1', '수기', '', '전화손님', '010-1111-2222', '', '', '', '수신', '메모'], ['', '', '', '', '', '', '', '', '', '', '', '', '', '', 'FALSE']]);
  const pizza = sheet('1월_팔자피자89_리드폼 (v3)', [RAW, raw('l:2', '2027-01-02T12:00:00+09:00', '1월_팔자피자89_리드폼 (v3)', '가상둘', 'p:+821033334444')]);
  const lip = sheet('1월_입술필러20_리드폼 (2)', [RAW, raw('l:1', '2027-01-02T01:00:00+00:00', '1월_입술필러20_리드폼', '가상하나', 'p:010-5555-6666')]);
  const other = sheet('11월_울쎄라_리드폼', [RAW, raw('l:9', '2026-11-02T01:00:00+00:00', '11월_입술필러_리드폼', '옛날', '010')]);
  const empty = sheet('1월_입술필러20_리드폼', [RAW]);
  const ss = { getSheets: () => [db, pizza, lip, other, empty] };
  assert.equal(c.callSync_(ss), 2);
  assert.equal(db.grid[2][4], '전화손님'); assert.equal(db.grid[2][10], '메모');
  assert.deepEqual(db.grid[3].slice(1, 7), ['l:1', '입술필러', '2027-01-02 10:00', '가상하나', '010-5555-6666', '1주일 이내']);
  assert.deepEqual(db.grid[4].slice(1, 7), ['l:2', '팔자피자', '2027-01-02 12:00', '가상둘', '010-3333-4444', '1주일 이내']);
  assert.equal(c.callSync_(ss), 0); // 다시 확인해도 중복 없음
  assert.equal(db.grid.length, 5);
  assert.equal(c.callRow_(db, 3, 'l:2'), 5); // 줄이 옮겨져도 접수 id 로 찾는다
  assert.throws(() => c.callRow_(db, 3, 'l:없음'));
});
