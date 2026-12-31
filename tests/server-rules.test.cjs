// 서버(Code.gs) 규칙 테스트: 메뉴 권한(보기·편집) 쓰기 검사, 보고서 이월 규칙, 자동화 계획 함수, 한 요청 안 id 위치표.
// Code.gs 를 vm 으로 읽고 Google 서비스(시트·속성·잠금)는 가짜로 바꿔 실행한다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8');
function load(props = {}) {
  const store = { ...props };
  const ctx = {
    console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in store ? store[k] : null), setProperty: (k, v) => { store[k] = v; }, deleteProperty: k => { delete store[k]; }, getProperties: () => ({ ...store }) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: (d, tz, f) => new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 10) },
  };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  ctx.staffList_ = () => []; ctx.stockEligible_ = () => false; ctx.isMarketingTeam_ = () => false; ctx.holidays_ = () => [];
  return { ctx, store };
}

test('보기 전용이면 그 메뉴 쓰기를 막고, 편집이면 통과', () => {
  const { ctx } = load({ PERMS: JSON.stringify({ 간호: ['daily', 'director', 'calendar'], 써니: [] }), PERMS_RO: JSON.stringify({ 써니: ['director'] }) });
  const ok = (b, me) => ctx.writeAllowed_(b, me);
  assert.equal(ok({ action: 'upsert', who: '공통' }, '간호'), false); // 일간보고서 없음 → 공용 캘린더 못 고침
  assert.equal(ok({ action: 'delete', who: '원장님' }, '간호'), false);
  assert.equal(ok({ action: 'reelsDelete' }, '간호'), false);
  assert.equal(ok({ action: 'upsert', who: '공통' }, '써니'), true);
  assert.equal(ok({ action: 'upsert', who: '원장님' }, '써니'), false); // 원장님 워크시트 보기 전용
  assert.equal(ok({ action: 'reelsStep' }, '써니'), true); // 릴스는 콘텐츠·원장님·일간보고서 중 하나만 편집이면 됨
  assert.equal(ok({ action: 'upsert', who: '간호' }, '간호'), true); // 자기 시트는 따로 막지 않음
  assert.equal(ok({ action: 'generate', who: '써니' }, '간호'), false); // 남의 보고서 강제 생성은 관리자만
  assert.equal(ok({ action: 'notify' }, '간호'), true); // 업무 요청은 누구나
  assert.equal(ok({ action: 'upsert', who: '원장님' }, ctx.ADMIN), true);
});

test('권한 저장: 숨긴 메뉴는 보기 전용 목록에서 빠지고, ro 를 안 보내면 기존 보기 전용 유지', () => {
  const { ctx, store } = load({ ACCESS_CODES: JSON.stringify({ a: '써니', b: '간호' }), PERMS_RO: JSON.stringify({ 간호: ['trial'] }) });
  ctx.permsSave_({ 써니: ['stock'], 간호: [] }, { 써니: ['stock', 'director'], 간호: [] });
  const saved = JSON.parse(store.PERMS_RO); assert.deepEqual(saved.써니, ['director']); assert.deepEqual(saved.간호, []);
  ctx.permsSave_({ 써니: [], 간호: [] });
  assert.deepEqual(JSON.parse(store.PERMS_RO).써니, ['director']);
});

test('보고서 이월: 데일리·반복 카드는 다시 시작 전, 끝난 업무는 안 넘김, 새 주엔 주간고정 하위 업무를 비움', () => {
  const { ctx, store } = load();
  const prev = [
    { id: 'd1', date: '2026-12-04', section: '데일리고정', col: '', status: 'done', text: '데일리' },
    { id: 'w1', date: '2026-12-04', section: '주간고정', col: '', status: 'done', text: '주간', completed: '2026-12-04' },
    { id: 'w1s', date: '2026-12-04', section: '하위업무', col: 'w1', status: 'done', text: '주간 하위' },
    { id: 't1', date: '2026-12-04', section: '변동업무', col: '', status: 'done', text: '끝난 일' },
    { id: 't2', date: '2026-12-04', section: '변동업무', col: '', status: 'doing', text: '하던 일' },
    { id: 'c1', date: '2026-12-04', section: '카드:x', col: 'rep:d', status: 'done', text: '매일 반복' },
    { id: 'c2', date: '2026-12-04', section: '카드:x', col: '', status: 'done', text: '한 번만' },
  ];
  let written = [];
  ctx.listRows = (who, from, to) => from === to ? [] : prev;
  ctx.monthSheet = () => ({ getLastRow: () => 1, getRange: () => ({ setValues: v => { written = v; } }) });
  const out = ctx.generateDay_('박선희', '2026-12-07', false); // 금 → 다음 주 월
  const byText = Object.fromEntries(out.rows.map(r => [r.text, r]));
  assert.equal(byText['데일리'].status, 'todo');
  assert.equal(byText['주간'].status, 'todo');
  assert.ok(!byText['주간 하위'], '새 주에는 주간고정 하위 업무를 넘기지 않음');
  assert.ok(!byText['끝난 일']);
  assert.equal(byText['하던 일'].status, 'doing');
  assert.equal(byText['매일 반복'].status, 'todo');
  assert.ok(!byText['한 번만']);
  assert.equal(written.length, out.rows.length);
  assert.ok(JSON.parse(store.GEN_MARKS)['박선희_2026-12-07']);
  assert.equal(ctx.generateDay_('박선희', '2026-12-07', false).skipped, true); // 같은 날 두 번 만들지 않음
});

test('자동화: 하위 업무 계획(중복 건너뛰기·교체)과 레퍼런스 계획(같은 링크 건너뛰기)', () => {
  const { ctx } = load();
  const rows = [{ id: 'p1', section: '주간고정', text: '블로그) 주제 선정 3건' }, { id: 'k1', section: '하위업무', col: 'p1', text: '써마지', status: 'done', order: '1' }, { id: 'k2', section: '하위업무', col: 'p1', text: '브이빔', status: 'todo', order: '2' }];
  let r = ctx.subtaskPlan_(rows, { date: 'd', items: ['써마지 ', '울쎄라', '울쎄라'] });
  assert.deepEqual([...r.add], ['울쎄라']); assert.equal(r.startOrder, 3);
  r = ctx.subtaskPlan_(rows, { date: 'd', items: ['A'], replace: true }); assert.deepEqual([...r.remove.map(x => x.id)], ['k2']);
  assert.throws(() => ctx.subtaskPlan_(rows, { date: 'd', parent: '없음', items: ['a'] }), /찾지 못했/);
  const plan = [{ row: 5, v: ['국내', '내부촬영', '기존', '', '', 'https://www.instagram.com/reel/ABC/?igsh=x', ''] }];
  const p = ctx.reelsRefPlan_(plan, ['https://instagram.com/reel/ABC', 'https://www.instagram.com/p/NEW/', { link: 'https://instagram.com/p/NEW#x' }, '메시지'], '2026-12-05');
  assert.deepEqual([...p.skipped.map(x => x.row)], [5, 0]); assert.deepEqual([...p.invalid], ['메시지']); assert.equal(p.add.length, 1); assert.equal(p.add[0][1], '미배치');
});

test('igMedia: 계정 목록에서 찾아 주소만 돌려주고, 한 계정 오류·남의 글·새 글을 구분한다', () => {
  const { ctx } = load({ IG_ACCESS_TOKENS: 'bad,good' }), mem = {}, calls = [];
  ctx.CacheService = { getScriptCache: () => ({ get: k => mem[k] ?? null, put: (k, v) => { mem[k] = v; }, remove: k => { delete mem[k]; } }) };
  let posts = [{ id: '1', permalink: 'https://www.instagram.com/reel/OURS_1/' }], bad = false;
  ctx.instagramRequest_ = (path, token) => {
    calls.push(path); if (token === 'bad') { if (bad) throw new Error('토큰 만료'); return { data: [] }; }
    if (path.startsWith('me/media')) return { data: posts, paging: { next: 'https://x/?access_token=SECRET' } };
    return path.startsWith('1?') ? { media_type: 'VIDEO', media_url: 'https://v/1.mp4', thumbnail_url: 'https://t/1.jpg' } : { media_type: 'CAROUSEL_ALBUM', children: { data: [{ media_type: 'IMAGE', media_url: 'https://i/a.jpg' }, { media_type: 'VIDEO' }] } };
  };
  const j = c => JSON.parse(JSON.stringify(ctx.igMedia_(c)));
  assert.deepEqual(j('OURS_1'), { found: true, items: [{ video: true, url: 'https://v/1.mp4', thumb: 'https://t/1.jpg' }] });
  const n = calls.length; j('OURS_1'); assert.equal(calls.length, n); // 캐시
  assert.deepEqual(j('OTHERS'), { found: false }); assert.equal(calls.length, n); // 방금 읽은 목록이면 다시 읽지 않음
  posts = [...posts, { id: '2', permalink: 'https://www.instagram.com/p/NEW_2/' }];
  Object.keys(mem).filter(k => k.startsWith('igix:')).forEach(k => { const v = JSON.parse(mem[k]); v.t -= 200000; mem[k] = JSON.stringify(v); });
  bad = true; assert.deepEqual(j('NEW_2').items, [{ video: false, url: 'https://i/a.jpg', thumb: '' }, { video: true, url: '', thumb: '' }]);
  assert.throws(() => ctx.igMedia_('OTHERS'), /토큰 만료/);
  Object.keys(mem).filter(k => k.startsWith('igix:')).forEach(k => { delete mem[k]; }); // 만료된 계정은 한 번만 시도하고 10분간 건너뛴다
  assert.throws(() => ctx.igMedia_('OTHERS'), /토큰 만료/); const m = calls.length; assert.deepEqual(j('OTHERS'), { found: false }); assert.equal(calls.length, m);
  assert.throws(() => ctx.igMedia_('../me'), /주소/);
  assert.ok(!JSON.stringify(mem).includes('SECRET'));
});

test('igAll: 계정별 주소 묶음을 캐시하고 igMedia 와 함께 쓰며, 오류 계정은 건너뛴다', () => {
  const { ctx } = load({ IG_ACCESS_TOKENS: 'bad,good' }), mem = {}; let calls = 0;
  ctx.CacheService = { getScriptCache: () => ({ get: k => mem[k] ?? null, put: (k, v) => { mem[k] = v; }, putAll: o => Object.assign(mem, o), getAll: ks => Object.fromEntries(ks.filter(k => k in mem).map(k => [k, mem[k]])) }) };
  ctx.instagramRequest_ = (p, token) => { calls++; if (token === 'bad') throw new Error('토큰 만료'); return { data: [{ permalink: 'https://www.instagram.com/reel/OURS_1/', media_type: 'VIDEO', media_url: 'v', thumbnail_url: 't' }], paging: { next: 'https://x/?access_token=SECRET' } }; };
  const want = { media: { OURS_1: [{ video: true, url: 'v', thumb: 't' }] } }, run = () => JSON.parse(JSON.stringify(ctx.igAll_()));
  assert.deepEqual(run(), want); assert.equal(calls, 2); assert.deepEqual(run(), want);
  assert.equal(ctx.igMedia_('OURS_1').items[0].url, 'v'); assert.equal(calls, 2);
  assert.ok(!JSON.stringify(mem).includes('SECRET'));
});

test('계정별 이름의 인스타 토큰: 연결됨으로 본다(수집은 ig-sync.test.cjs)', () => {
  const { ctx } = load({ IG_ACCESS_TOKEN: 'a', IG_ACCESS_TOKEN_ARSKIN: 'a', IG_ACCESS_TOKEN_FIGO: 'b', SUPABASE_SECRET: 'x' });
  assert.deepEqual([...ctx.igTokens_()], ['a', 'b']);
  assert.equal(ctx.instagramSync_(false, true).configured, true);
  assert.equal(load().ctx.instagramSync_(true).configured, false);
  assert.deepEqual([...load({ IG_ACCESS_TOKENS: 'c,d', IG_ACCESS_TOKEN_FIGO: 'b' }).ctx.igTokens_()], ['c', 'd']);
});

test('id 위치표: 한 번 읽고, 줄을 지우면 아래 줄 위치를 당긴다', () => {
  const { ctx } = load();
  let reads = 0; const ids = ['a', 'b', 'c'];
  const sh = { getParent: () => ({ getId: () => 'S' }), getSheetId: () => 1, getLastRow: () => ids.length + 1, getRange: () => ({ getDisplayValues: () => { reads++; return ids.map(x => [x]); } }) };
  assert.equal(ctx.findRow(sh, 'c'), 4); assert.equal(ctx.findRow(sh, 'a'), 2); assert.equal(reads, 1);
  const pos = ctx.idPos_(sh); delete pos.a; Object.keys(pos).forEach(k => { if (pos[k] > 2) pos[k]--; });
  assert.equal(ctx.findRow(sh, 'c'), 3);
});

test('오버타임·오프표 권한: 골져스차 = 차가영, 처음 한 번 예전 규칙으로 옮김, 엑셀·히스토리는 켠 사람만', () => {
  const { ctx, store } = load({ ACCESS_CODES: JSON.stringify({ a: '골져스차', b: '정지은', c: '원장님' }) });
  ctx.staffList_ = () => [{ name: '차가영', alias: '골져스차', team: '상담' }, { name: '정지은', alias: '', team: '간호' }];
  ctx.xsPermMigrate_();
  assert.equal(ctx.revenueOnly_('골져스차'), false);
  const acc = (k, me) => ctx.xsAccess_(k, me, false);
  assert.deepEqual({ ...acc('overtime', '골져스차') }, { read: true, edit: true, mgr: true, up: true });
  assert.deepEqual({ ...acc('overtime', '정지은') }, { read: true, edit: false, mgr: false, up: false }); // 예전처럼 보기만
  // #134(2026-12-11): 오프표·연차표는 관리자(전성환)만 — 직원·원장님은 서버 조회부터 막힌다
  assert.equal(acc('offsheet', '정지은').read, false);
  assert.equal(acc('offsheet', '원장님').read, false);
  assert.deepEqual({ ...acc('offsheet', '전성환') }, { read: true, edit: true, mgr: true, up: true });
  assert.equal(ctx.leaveAdmin_('골져스차'), true); // 관리자급 이름 목록도 본명으로
  assert.ok(store.XS_PERM_MIG);
  // 권한표로 정지은에게 오버타임 편집 + 엑셀 보기만 주기
  ctx.permsSave_({ 골져스차: [], 정지은: [], 원장님: [] }, { 정지은: ['overtime:dl'] });
  assert.deepEqual({ ...acc('overtime', '정지은') }, { read: true, edit: true, mgr: true, up: false });
  ctx.permsSave_({ 골져스차: [], 정지은: ['overtime:dl'], 원장님: [] }, {});
  assert.equal(acc('overtime', '정지은').mgr, false);
  assert.equal(acc('offsheet', '정지은').read, false); // 권한표에서 켜도 관리자 전용이라 안 열린다
  // 실장님만 권한표를 따른다. 잠겨 있던 동안 적힌 「없음」은 처음 한 번만 지운다
  store.PERMS = '{"골져스차":["offsheet","daily"],"정지은":["offsheet"]}'; store.PERMS_ON = '{}'; delete store.OFF_MGR_MIG;
  assert.deepEqual({ ...acc('offsheet', '골져스차') }, { read: true, edit: true, mgr: false, up: false });
  assert.deepEqual(JSON.parse(store.PERMS), { 골져스차: ['daily'], 정지은: ['offsheet'] });
  ctx.permsSave_({ 골져스차: ['offsheet:dl'], 정지은: [], 원장님: [] }, { 골져스차: ['offsheet'] }, ctx.PERMS_V);
  assert.deepEqual({ ...acc('offsheet', '골져스차') }, { read: true, edit: false, mgr: false, up: false });
  ctx.permsSave_({ 골져스차: ['offsheet', 'offsheet:dl'], 정지은: [], 원장님: [] }, {}, ctx.PERMS_V); assert.equal(acc('offsheet', '골져스차').read, false);
  assert.equal(acc('offsheet', '정지은').read, false); assert.equal(acc('offsheet', '원장님').read, false);
});

test('새 해 탭: 오프표 입력·주차·연도, 오버타임 분, 연차 이월', () => {
  const { ctx } = load();
  const row = (lab, n) => ['', lab, ...Array.from({ length: n }, (_, i) => String(i + 1))];
  const off = [['', '', '', '', '', '1'], row('2026.2월', 28), ['', '김', 'OFF', '', '대휴'], ['', '비고: 메모'], []];
  const f = off.map(r => r.map(() => ''));
  let p = ctx.xsResetPlan_('offsheet', off, f, 2027);
  const has = (arr, r, c) => arr.some(x => x[0] === r && x[1] === c);
  assert.ok(has(p.clear, 2, 2) && has(p.clear, 2, 4)); // OFF·대휴 비움
  assert.ok(p.set.some(x => x[0] === 1 && x[2] === '2027.2월'));
  assert.ok(p.set.some(x => x[0] === 0 && x[1] === 8 && x[2] === 1)); // 2027-02-07(일) → 1주차
  assert.ok(p.set.some(x => x[0] === 3 && x[2] === '비고:'));
  const ot = [['', '', ...Array.from({ length: 31 }, (_, i) => '1/' + (i + 1)), '합계'], ['', '이수진', '', '58', ...Array(29).fill(''), '58']];
  const of = ot.map(r => r.map(() => '')); of[1][33] = '=SUM(C2:AG2)';
  p = ctx.xsResetPlan_('overtime', ot, of, 2027);
  assert.ok(has(p.clear, 1, 3)); assert.ok(!has(p.clear, 1, 33)); // 합계 수식은 그대로
  const lv = [['', '2026년 연차'], ['', '', '이름', '입사', '', '이월', '1월', '2월', '남은 연차', '누적 사용'], ['', '1', '차가영', '2025', '', '26', '1', '', '24', '2'], ['', '', '', '', '', '', '', '1']];
  const lf = lv.map(r => r.map(() => '')); lf[2][8] = '=x'; lf[2][9] = '=y';
  p = ctx.xsResetPlan_('leave', lv, lf, 2027);
  assert.ok(p.set.some(x => x[0] === 0 && x[2] === '2027년 연차'));
  assert.ok(p.set.some(x => x[0] === 2 && x[1] === 5 && x[2] === 24)); // 이월 = 지난해 남은
  assert.ok(has(p.clear, 2, 6) && has(p.clear, 3, 7));
});

test('별칭 계정도 직원 명단 팀으로 판단(콜 DB: 상담팀 실장님)', () => {
  const { ctx } = load({ PERMS: JSON.stringify({ 골져스차: ['calendar', 'daily', 'director', 'team', 'team:check'] }) });
  ctx.staffList_ = () => [{ name: '차가영', alias: '골져스차', team: '상담' }];
  const d = ctx.denyFor_('골져스차');
  assert.ok(!d.includes('calls')); // 상담팀이라 콜 DB 열림
  assert.ok(d.includes('daily') && d.includes('calendar') && d.includes('director') && d.includes('team')); // 마케팅 메뉴는 닫힘
});

test('수가표: 병합 빈칸 이어받기, 가격 없는 행은 분류 메모, 오른쪽 블록도 읽음', () => {
  const { ctx } = load();
  const row = (l, r = []) => { const a = Array(20).fill(''); l.forEach((v, i) => { a[i] = v; }); r.forEach((v, i) => { a[11 + i] = v; }); return a; };
  const ko = [row(['', '', '', '정가']),
    row(['티타늄', '페이스', '40kj', '86', '94.6', '', '44', '48.4', 'LED'], ['실리프팅', '민트실', '1줄', '15', '16.5', '', '7.9', '8.69', 'LED 20']),
    row(['', '', '60kj', '118', '129.8', '', '60', '66'], ['', '*이마거상 4줄 40M']),
    row(['', '울쎄라 100샷 추가 시 +30M'], ['', '', '', '수입필러 변경 +20M'])];
  const zh = ko.map(r => r.slice()); zh[1][1] = '面部';
  const c = ctx.priceParse_(ko, zh);
  assert.deepEqual([...c.map(x => x.name)], ['티타늄', '실리프팅']);
  assert.equal(c[0].rows[1].item, '페이스'); assert.equal(c[0].rows[1].care, 'LED'); assert.deepEqual([...c[0].rows[1].sale], ['60', '66']);
  assert.equal(c[0].rows[0].zh.item, '面部');
  assert.equal(c[0].rows[2].note, '울쎄라 100샷 추가 시 +30M');
  assert.equal(c[1].rows[1].note, '*이마거상 4줄 40M'); assert.equal(c[1].rows[2].note, '수입필러 변경 +20M');
});

test('메모 → 볼트 경로: 폴더는 하위 폴더, 같은 제목은 (2), 금지 문자·사진 링크 정리', () => {
  const { ctx } = load();
  const f = ctx.memoVaultFiles_({ folders: [{ id: 'f1', name: '회의/기록' }], notes: [
    { id: 'a', title: '주간 회의', folder: 'f1', text: '![도면](memo:abc)', created: '1' },
    { id: 'b', title: '주간 회의', folder: 'f1', text: 'x', created: '2' },
    { id: 'c', title: '', folder: 'zz', text: 'y', created: '3' }] });
  assert.deepEqual(Object.keys(f).sort(), ['대시보드 메모/제목 없음.md', '대시보드 메모/회의 기록/주간 회의 (2).md', '대시보드 메모/회의 기록/주간 회의.md']);
  assert.ok(f['대시보드 메모/회의 기록/주간 회의.md'].includes('(사진 도면: 대시보드 메모장에서 보기)'));
});

test('오버타임 합계: 같은 달 다른 줄엔 수식이 있는데 빈 합계 칸만 =SUM 으로 채움', () => {
  const { ctx } = load();
  const head = ['', '', ...Array.from({ length: 31 }, (_, i) => '12/' + (i + 1)), '합계'];
  const v = [head, ['', '차가영', '', '', '', '15', ...Array(27).fill(''), '15'], ['', '장혜린', '', '', '20', '-8', ...Array(27).fill(''), ''], ['', '박선희', ...Array(31).fill(''), '7'], []];
  const f = v.map(r => r.map(() => '')); f[1][33] = '=SUM(C2:AG2)';
  assert.equal(JSON.stringify(ctx.xsSumPlan_(v, f)), JSON.stringify([[2, 33, "=SUM(C3:AG3)"]])); // 직접 적은 7 은 그대로
  const f2 = v.map(r => r.map(() => '')); // 수식 없는 블록(예전 양식)은 건드리지 않음
  assert.equal(ctx.xsSumPlan_(v, f2).length, 0);
});

test('오프표·오버타임 수식 입력: = 수식은 받고, 바깥 주소 부르는 함수는 막음', () => {
  const { ctx } = load();
  assert.equal(ctx.xsFormulaOk_('=SUM(C3:AG3)'), true);
  assert.equal(ctx.xsFormulaOk_(' =C3*1.5'), true);
  assert.equal(ctx.xsFormulaOk_('='), false);
  assert.equal(ctx.xsFormulaOk_('합계'), false);
  assert.equal(ctx.xsFormulaOk_('=IMPORTXML("https://x","//a")'), false);
  assert.equal(ctx.xsFormulaOk_('=image("https://x")'), false);
});

test('이번 달 먼저 불러오기: 오프표 YYYY.M월 · 오버타임 M/1 블록 줄 범위', () => {
  const { ctx } = load();
  const off = [['', '', '1'], ['', '2026.11월', '1'], ['', '김', 'OFF'], [], ['', '', '1'], ['', '2026.12월', '1'], ['', '김', ''], ['', '비고: x'], [], ['', '2027.1월']];
  assert.equal(JSON.stringify(ctx.xsMonthRows_(off, 12)), '[4,7]');
  const ot = [[], ['', '', '11/1'], ['', '차', '5'], [], ['', '', '12/1'], ['', '차', ''], ['', '장', '3']];
  assert.equal(JSON.stringify(ctx.xsMonthRows_(ot, 12)), '[3,6]');
  assert.equal(ctx.xsMonthRows_(ot, 1), null);
  assert.equal(JSON.stringify(ctx.xsMonthRows_([['', '2026.1월'], ['', '김']], 1)), '[0,1]'); // 2026.11월 과 헷갈리지 않음
});

test('새 공지만 잔디 전체공지방으로, 웹훅 실패해도 공지는 저장', () => {
  const sent = [], rows = [['id']];
  const { ctx } = load({ NOTICE_JANDI_WEBHOOK: 'https://wh.jandi.com/connect-api/webhook/1/x' });
  const sh = { appendRow: r => rows.push(r), getLastRow: () => rows.length, getMaxColumns: () => 11, getRange: (r) => ({ getDisplayValues: () => rows.map(x => [x[0]]), setValues() {}, setValue() {} }) };
  ctx.noticeSheet_ = () => sh; ctx.noticeList_ = () => [];
  ctx.Utilities.getUuid = () => 'abcdefgh-1'; ctx.Utilities.formatDate = () => '2026-12-07 15:00';
  ctx.UrlFetchApp = { fetch: (u, o) => { sent.push(JSON.parse(o.payload)); throw new Error('잔디 꺼짐'); } };
  ctx.notice_({ op: 'add', title: '휴진 안내', body: '내용' }, '원장님', false);
  assert.equal(rows.length, 2); // 실패해도 저장됨
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /^원내공지가 올라왔습니다\. 확인해주시면 감사하겠습니다!/);
  assert.match(sent[0].body, /#notice\)/);
  assert.equal(sent[0].connectInfo[0].title, '휴진 안내');
  ctx.notice_({ op: 'edit', id: 'nabcdefgh', title: '휴진 안내2' }, '원장님', false);
  ctx.notice_({ op: 'pin', id: 'nabcdefgh', pin: true }, '원장님', false);
  assert.equal(sent.length, 1); // 수정·고정은 안 보냄
});

test('연차 탭 사용 칸: 이름 아래 ━ 줄 M월 칸, 오프표 연차 1·Half 0.5', () => {
  const { ctx } = load();
  const lv = [['', '2026년 연차', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '이름'],
    ['', '', '이름', '입사날짜', '', '이월', '1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월', '남은 연차', '누적 사용', '', '', '이름', '입사날짜', '', '이월', '1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'],
    ['', '1', '차가영', '2025.04.07', '╂'], ['', '', '', '', '━'], ['', '2', '문다솜', '2026.03.02', '╂'], ['', '', '', '', '━']];
  assert.equal(JSON.stringify(ctx.offTallyCell_(lv, ['문다솜'], 12)), '[5,17]');
  assert.equal(ctx.offTallyCell_(lv, ['없는사람'], 12), null);
  const head = ['', '2026.12월'].concat(Array.from({ length: 31 }, (_, i) => String(i + 1)));
  const row = ['', '문다솜'].concat(Array(31).fill('')); row[2 + 6] = '연차'; row[2 + 21] = 'Half '; row[2 + 2] = 'OFF';
  assert.equal(ctx.offUsed_([head, row], ['문다솜'], '2026-12-07'), 1.5);
});

test('공지 보관/복원은 행·내용·고정을 보존하고 작성자만 쓸 수 있다', () => {
  const { ctx } = load();
  const a = ['n1','2026-12-10 09:00','테스트','보관 검사','본문과 첨부', '1','2026-12-10','2026-12-15','일본','1',''];
  const b = ['n2','2026-12-09 09:00','테스트','남은 공지'];
  const rows = [['id','at','by','title','body','pin','from','to','country','event','always'], a, b];
  let columns = 11;
  const sh = {
    getLastRow: () => rows.length, getMaxColumns: () => columns,
    insertColumnsAfter(from, n) { assert.equal(from, columns); columns += n; },
    getRange(row, col, nr = 1, nc = 1) {
      const val = (i, j) => String(rows[i]?.[j] ?? '').replace(/^'/,'');
      return {getDisplayValues: () => Array.from({length:nr}, (_, i) => Array.from({length:nc}, (_, j) => val(row+i-1,col+j-1))),
        getDisplayValue: () => val(row-1,col-1), setValue: x => { rows[row-1][col-1]=x; }, clearContent: () => { rows[row-1][col-1]=''; }};
    }
  };
  ctx.noticeSheet_ = () => sh; ctx.SpreadsheetApp = { flush() {} };
  ctx.Utilities.formatDate = () => '2026-12-11 09:00';
  ctx.noticeJandi_ = () => assert.fail('보관과 복원은 새 공지 알림을 보내면 안 됨');
  const writer = '원장님', viewer = '직원';
  const run = (op, user = writer, audit = false) => JSON.parse(JSON.stringify(ctx.notice_({op,id:'n1'},user,audit)));
  assert.deepEqual(run('list').notices.map(n => n.id), ['n1','n2']);
  assert.throws(() => run('archive', viewer), /권한/);
  assert.throws(() => run('archive', writer, true), /권한/);
  const before = [...a];
  const archived = run('archive');
  assert.deepEqual(archived.notices.map(n => n.id), ['n2']);
  assert.deepEqual(archived.archived.map(n => n.id), ['n1']);
  assert.equal(archived.archived[0].archivedAt, '2026-12-11 09:00');
  assert.equal(rows.length, 3);
  assert.deepEqual(a.slice(0,11), before);
  assert.deepEqual(run('list',viewer), {notices:archived.notices, can:false});
  assert.throws(() => run('restore',viewer),/권한/);
  assert.throws(() => run('delete'),/복원/);
  assert.deepEqual(run('archive').archived, archived.archived);
  const restored = run('restore');
  assert.deepEqual(restored.archived, []);
  assert.equal(restored.notices[0].pin,true);
  assert.equal(restored.notices[0].body,'본문과 첨부');
  assert.equal(restored.notices[0].country,'일본');
  assert.deepEqual(a.slice(0,11), before);
  assert.deepEqual(run('restore'),restored);
});

test('메뉴 권한: 팀 기본값으로 막힌 메뉴도 권한 표에서 켜면 보이고, 표는 실제 값을 보여 준다', () => {
  const { ctx, store } = load({ ACCESS_CODES: JSON.stringify({ a: '마케터A', b: '간호A', c: '상담A' }), PERMS: '{"마케터A":[],"간호A":[],"상담A":[]}', PERMS_ON: '{}' });
  vm.runInContext("stockEligible_ = function (me) { return me === '간호A'; }; isMarketingTeam_ = function (me) { return me === '마케터A'; };", ctx);
  let team = '상담'; ctx.staffList_ = () => [{ name: '마케터A', team: '마케팅' }, { name: '간호A', team: '간호' }, { name: '상담A', team }];
  const gated = n => ctx.TEAM_KEYS_.filter(k => !ctx.denyFor_(n).includes(k)).join();
  assert.equal(gated('마케터A'), ''); assert.equal(gated('간호A'), 'stock,overtime'); assert.equal(gated('상담A'), 'calls,overtime'); // 배포만으로 새로 열리는 사람 없음
  let view = ctx.permsView_(); assert.ok(view.마케터A.includes('stock')); // 표에도 「없음」

  ctx.permsSave_({ 마케터A: [], 간호A: [], 상담A: [] }, {}); // 예전 화면이 저장: 막힌 메뉴가 열리지 않는다
  assert.equal(gated('마케터A'), ''); assert.equal(gated('간호A'), 'stock,overtime');

  view.마케터A = view.마케터A.filter(k => k !== 'stock'); ctx.permsSave_(view, {}, ctx.PERMS_V);
  assert.equal(gated('마케터A'), 'stock'); assert.equal(gated('간호A'), 'stock,overtime'); assert.equal(gated('상담A'), 'calls,overtime');
  assert.ok(!ctx.permsView_().마케터A.includes('stock'));
  ctx.stockRead_ = () => ({ items: [], month: '' });
  assert.equal(ctx.stock_({ op: 'list' }, '마케터A', false).canLog, false); // 서버도 보기는 열리고 입고·출고 입력은 간호·피부팀만
  assert.throws(() => ctx.stock_({ op: 'list' }, '상담A', false), /권한이 없습니다/); assert.throws(() => ctx.stock_({ op: 'list' }, '', false), /권한이 없습니다/);

  ctx.permsMove_('마케터A', '마케터B'); assert.ok(JSON.parse(store.PERMS_ON).마케터B.includes('stock')); ctx.permsMove_('마케터B', '마케터A'); // 이름이 바뀌어도 따라감
  team = '간호'; vm.runInContext("denyFor_.staff = null; stockEligible_ = function (me) { return me !== '마케터A'; };", ctx);
  assert.equal(gated('상담A'), 'stock,overtime'); // 팀을 옮기면 새 팀 기본값

  view = ctx.permsView_(); view.마케터A.push('stock'); view.간호A.push('stock'); ctx.permsSave_(view, {}, ctx.PERMS_V);
  assert.equal(gated('마케터A'), ''); assert.equal(gated('간호A'), 'overtime'); // 끄면 다시 안 보임
});

test('재고 부족 기준 담당: 지정 전에는 간호 부서 팀장, 간호 직원이 늘어도 유지되고 보기 권한이면 막힌다', () => {
  const { ctx, store } = load({ PERMS: '{}', PERMS_ON: '{}', PERMS_RO: '{}' });
  vm.runInContext('stockEligible_ = function () { return true; };', ctx);
  let staff = [{ name: '간호A', alias: '별칭A', team: '간호', pos: '팀장' }]; ctx.staffList_ = () => staff; ctx.stockRead_ = () => ({ items: [], month: '' });
  const can = me => { vm.runInContext('CANON_ = null; denyFor_.staff = null;', ctx); const d = ctx.stock_({ op: 'list' }, me, !ctx.canEdit_(me, 'stock')); return [d.canEdit, d.canLog].join(); };
  assert.equal(can('간호A'), 'true,true');
  staff = [...staff, { name: '간호B', team: '간호', pos: '사원' }, { name: '상담A', team: '상담', pos: '팀장' }];
  assert.equal(can('간호A'), 'true,true'); assert.equal(can('별칭A'), 'true,true'); assert.equal(can('간호B'), 'false,true'); assert.equal(can('상담A'), 'false,false');
  store.PERMS_RO = '{"간호A":["stock"]}'; assert.equal(can('간호A'), 'false,false'); store.PERMS_RO = '{}';
  store.STOCK_LEAD = '간호B'; assert.equal(can('간호A'), 'false,true'); assert.equal(can('간호B'), 'true,true'); // 관리자가 지정하면 그 사람
});

test('원장님에게 숨길 카드: 원장님 본인·편집 권한 없는 계정은 못 바꾼다', () => {
  const { ctx } = load({ PERMS_RO: JSON.stringify({ 써니: ['director'] }) });
  assert.throws(() => ctx.cardsSave_('원장님', '원장님숨김', [{ id: 'dfu' }]));
  assert.throws(() => ctx.cardsSave_('써니', '원장님숨김', [{ id: 'dfu' }]));
  assert.equal(ctx.cardsSave_('쨍이', '원장님숨김', [{ id: 'dfu' }])['원장님숨김'][0].id, 'dfu');
});
