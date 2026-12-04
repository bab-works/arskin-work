const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

function fixture() {
  const values = [
    ['', '', '', '', '', ''], ['', '', '', '', '', ''], ['', '', '', '', '', ''],
    ['', '', '', '', '', ''], ['품목', '단위', '전월', '입고', '출고', '현재고'],
    ['품목 A', '개', 20, 1000, 3, 1017], ['합계', '', 20, 1000, 3, 1017],
  ];
  const formulas = values.map(() => ['', '', '', '', '', '']);
  formulas[5][5] = '=C6+D6-E6'; formulas[6][2] = '=SUM(C6:C6)';
  const writes = []; let locked = false;
  const props = { INVENTORY_CUR: 'fixture-month' };
  const sheet = {
    getName: () => '간호_소모품', getLastRow: () => values.length,
    getRange(row, col, height = 1, width = 1) {
      const slice = source => source.slice(row - 1, row - 1 + height).map(r => r.slice(col - 1, col - 1 + width));
      return {
        getValues: () => slice(values), getFormulas: () => slice(formulas),
        getDisplayValues: () => slice(values).map(r => r.map(v => typeof v === 'number' ? v.toLocaleString('en-US') : String(v))),
        setValue(v) { assert.ok(locked); writes.push([row, col, v]); values[row - 1][col - 1] = v; },
        setValues(v) { assert.ok(locked); writes.push([row, col, v]); v.forEach((r, i) => r.forEach((x, j) => values[row - 1 + i][col - 1 + j] = x)); },
      };
    },
  };
  const ss = {
    getId: () => 'fixture-month', getSheets: () => [sheet],
    getSheetByName: name => name === '통합 요약' ? { getRange: () => ({ getDisplayValue: () => '2026년 12월' }) } : name === sheet.getName() ? sheet : null,
  };
  const ctx = vm.createContext({ console, Utilities: {
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    computeDigest: (_, s) => [...crypto.createHash('sha256').update(s).digest()],
  }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] }) },
  LockService: { getScriptLock: () => ({ waitLock: () => { assert.ok(!locked); locked = true; }, releaseLock: () => { locked = false; } }) },
  SpreadsheetApp: { openById: id => { assert.equal(id, props.INVENTORY_CUR); return ss; }, flush: () => { values[5][5] = values[5][2] + (+values[5][3] || 0) - (+values[5][4] || 0); } },
  });
  vm.runInContext(fs.readFileSync(require.resolve('../apps-script/Code.gs'), 'utf8'), ctx);
  ctx.staffList_ = () => [{ name: '간호 테스트', team: '간호' }, { name: '피부 테스트', team: '피부' }];
  ctx.revenueOnly_ = me => me === '매출 테스트';
  const read = (me = '간호 테스트', tab) => ctx.inventory_({ op: 'read', tab }, me, false);
  const body = () => { const d = read(); return { op: 'save', fileId: d.fileId, period: d.period, tab: d.tab, row: 6, version: d.rows[0].version, changes: { incoming: 1001, outgoing: 4 } }; };
  return { ctx, values, formulas, props, writes, read, body, locked: () => locked };
}

test('관리자는 조회만, 간호·피부팀은 조회와 수정, 다른 계정은 차단', () => {
  const f = fixture();
  for (const admin of f.ctx.OFFBOARDERS) { assert.ok(f.read(admin)); assert.equal(f.read(admin).canEdit, false); assert.throws(() => f.ctx.inventory_(f.body(), admin, false), /간호·피부/); }
  for (const team of ['간호 테스트', '피부 테스트']) assert.equal(f.read(team).canEdit, true);
  for (const other of ['', '일반 테스트', '매출 테스트']) assert.throws(() => f.read(other), /접근 권한/);
  assert.throws(() => f.ctx.inventory_({ op: 'read' }, f.ctx.ADMIN, true), /접근 권한/);
  assert.equal(f.writes.length, 0);
});
test('표시 형식과 원본 숫자를 구분하고 합계행은 제외', () => {
  const f = fixture(), d = f.read();
  assert.equal(d.rows.length, 1); assert.equal(d.rows[0].values[3], '1,000'); assert.equal(d.rows[0].quantities[0], 1000);
  assert.equal(d.rows[0].formulas[5], true);
});
test('입고·출고만 잠금 안에서 저장하고 현재고 수식은 보존', () => {
  const f = fixture(), b = f.body(), d = f.ctx.inventory_(b, '피부 테스트', false);
  assert.equal(f.writes.length, 1); assert.equal(f.writes[0][1], 4);
  assert.equal(f.values[5][2], 20); assert.equal(f.formulas[5][5], '=C6+D6-E6');
  assert.equal(d.rows[0].values[5], '1,017'); assert.equal(f.locked(), false);
});
test('한 칸 수정 시 옆 수식은 보존', () => {
  const f = fixture(); f.formulas[5][4] = '=SUM(E8:E9)';
  const b = f.body(); b.changes = { incoming: 8 };
  f.ctx.inventory_(b, '간호 테스트', false);
  assert.equal(f.writes.length, 1); assert.equal(f.writes[0][1], 4); assert.equal(f.formulas[5][4], '=SUM(E8:E9)');
});
test('동시 수정, 파일 전환, 기준월 변경, 품목 변경은 저장하지 않음', () => {
  for (const mutate of [
    (f, b) => { f.values[5][3] = 17; },
    (f, b) => { b.fileId = 'old-month'; },
    (f, b) => { b.period = '2026년 11월'; },
    (f, b) => { f.values[5][0] = '다른 품목'; },
  ]) {
    const f = fixture(), b = f.body(); mutate(f, b);
    assert.throws(() => f.ctx.inventory_(b, '간호 테스트', false), /새로고침/);
    assert.equal(f.writes.length, 0); assert.equal(f.locked(), false);
  }
});
test('수식·헤더가 다른 표·잘못된 요청은 모두 쓰기 전에 차단', () => {
  for (const mutate of [
    (f, b) => { f.formulas[5][3] = '=SUM(D8:D9)'; b.version = f.read().rows[0].version; },
    (f, b) => { f.values[4][3] = '가격'; },
    (f, b) => { b.changes = { incoming: 1, price: 2 }; },
    (f, b) => { b.row = 7; },
    (f, b) => { b.row = '6'; },
    (f, b) => { b.tab = 'staff'; },
    (f, b) => { b.op = 'delete'; },
    ...[-1, Infinity, NaN, 1e13, '=1+1', null, true, {}].map(v => (f, b) => { b.changes.outgoing = v; }),
  ]) {
    const f = fixture(), b = f.body(); mutate(f, b);
    assert.throws(() => f.ctx.inventory_(b, '간호 테스트', false));
    assert.equal(f.writes.length, 0); assert.equal(f.locked(), false);
  }
});
test('0과 빈칸 저장 허용', () => {
  const f = fixture(), b = f.body(); b.changes = { incoming: 0, outgoing: '' };
  f.ctx.inventory_(b, '간호 테스트', false);
  assert.equal(f.values[5][3], 0); assert.equal(f.values[5][4], '');
});
