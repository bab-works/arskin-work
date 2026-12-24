// 연월차: 오프표 성명(문다솜·장혜린)과 직원 명단 이름(다솜·lovehyelorn)이 달라도 같은 사람으로 묶이는지 확인한다.
// app.js는 화면 코드라 통째로 불러올 수 없어서, 이름 맞추기 함수만 파일에서 떼어 내 실행한다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
function sheet(a, b) {
  const i = src.indexOf(a), j = src.indexOf(b);
  assert.ok(i >= 0 && j > i, `app.js에서 구간을 찾지 못했습니다: ${a}`);
  return src.slice(i, j);
}
const code = sheet('  const nameKey = s =>', '  const staffOf = n =>') + sheet('  function normalizeLeaves()', '  // 발생 연차');

const staff = [
  { name: 'lovehyelorn', alias: '장혜린', label: '장혜린', team: '마케팅' },
  { name: '다솜', alias: '', label: '다솜', team: '상담' },
  { name: '박선희', alias: '써니', label: '써니', team: '마케팅' },
];
function load(leaves = []) {
  const state = { staff, leaves };
  const staffAll = () => staff, disp = n => n;
  return new Function('staffAll', 'disp', 'state', 'ModeKit', `${code}; return { lvWho, normalizeLeaves };`)(staffAll, disp, state, { view: false });
}

test('오프표 성명을 직원 명단 이름으로 맞춘다', () => {
  const { lvWho } = load();
  assert.equal(lvWho('장혜린', staff), 'lovehyelorn'); // 별칭이 본명과 같은 사람
  assert.equal(lvWho('문다솜', staff), '다솜'); // 성이 붙은 오프표 이름
  assert.equal(lvWho('장혜린 연차', staff), 'lovehyelorn'); // 종류가 같이 적힌 칸
  assert.equal(lvWho(' 써니 ', staff), '박선희'); // 별칭으로 적힌 칸
  assert.equal(lvWho('없는사람', staff), '없는사람'); // 명단에 없으면 그대로
  assert.equal(lvWho('김민수', [{ name: '김민', label: '김민' }]), '김민수'); // 앞부분만 겹치는 다른 이름은 건드리지 않음
});

test('연차 목록을 맞추면 같은 날 직접 등록한 건이 오프표 건을 덮는다', () => {
  const state = { staff, leaves: [
    { id: 'X1', date: '2026-12-08', who: '문다솜', kind: '연차', src: 'off' },
    { id: 'X2', date: '2026-12-09', who: '장혜린', kind: '반차', src: 'off' },
    { id: 'D1', date: '2026-12-09', who: 'lovehyelorn', kind: '연차' },
    { id: 'D2', date: '2026-12-03', who: '다솜', kind: '오전 반차' },
  ] };
  const run = new Function('staffAll', 'disp', 'state', 'ModeKit', `${code}; return normalizeLeaves;`)(() => staff, n => n, state, { view: false });
  run();
  assert.deepEqual(state.leaves.map(l => `${l.id}:${l.who}`), ['X1:다솜', 'D1:lovehyelorn', 'D2:다솜']);
  assert.equal(state.leaves[0].from, '문다솜'); // 원래 이름은 남겨 둔다
});
