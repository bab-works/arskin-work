// 충돌·오류 가드 테스트: 병합 표시가 남았는지, 화면 id·CSS 애니메이션 이름이 겹치는지,
// index.html 이 부르는 파일이 다 있는지, 스크립트가 문법 오류 없이 읽히는지 확인한다.
// (같은 @keyframes 이름이 두 번 정의되면 뒤엣것이 앞엣것을 덮어써 애니메이션이 엉뚱하게 동작한다 — popIn 사고)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const JS = ['app.js', 'cal-kit.js', 'calls-hub.js', 'config.js', 'content-hub.js', 'gestures.js', 'help.js',
  'leave-form.js', 'login.js', 'memo-hub.js', 'memo-md.js', 'mode-kit.js', 'profile.js', 'revenue-hub.js', 'revenue-model.js',
  'sheet-hub.js', 'stock-hub.js', 'trial-hub.js', 'ui-kit.js'];
const CSS = ['styles.css', 'cal-kit.css', 'ui-kit.css', 'leave-form.css'];
const HTML = ['index.html', 'content-hub.html'];

test('병합 충돌 표시(<<<<<<< · ======= · >>>>>>>)가 코드에 남아 있지 않다', () => {
  const hit = [];
  [...JS, ...CSS, ...HTML, 'apps-script/Code.gs'].forEach(f => {
    read(f).split('\n').forEach((line, i) => {
      if (/^(<{7}|={7}|>{7})/.test(line)) hit.push(`${f}:${i + 1}`);
    });
  });
  assert.deepEqual(hit, []);
});

test('화면 id 와 CSS @keyframes 이름이 겹치지 않는다', () => {
  HTML.forEach(f => {
    const ids = [...read(f).matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    assert.deepEqual([...new Set(dup)], [], `${f} 중복 id`);
  });
  const names = [];
  CSS.forEach(f => read(f).matchAll(/@keyframes\s+([\w-]+)/g).forEach(m => names.push(m[1])));
  const dup = names.filter((x, i) => names.indexOf(x) !== i);
  assert.deepEqual([...new Set(dup)], [], '중복 @keyframes 이름');
});

test('index.html 이 부르는 파일은 모두 있고 캐시 버전(?v=)이 붙어 있다', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([\w./-]+\.(?:js|css))(\?v=[^"]*)?"/g)];
  assert.ok(refs.length > 5);
  const bad = refs.filter(([, file, q]) => !fs.existsSync(path.join(ROOT, file)) || !q).map(([, f, q]) => f + (q || ' (버전 없음)'));
  assert.deepEqual(bad, []);
});

test('모든 프런트 스크립트와 Code.gs 가 문법 오류 없이 읽힌다', () => {
  JS.forEach(f => assert.doesNotThrow(() => new Function(read(f)), `${f} 문법 오류`));
  assert.doesNotThrow(() => new Function(read('apps-script/Code.gs')), 'Code.gs 문법 오류');
});

test('원내 공지 보관 열 이름과 서버 권한 상수 자리가 어긋나지 않는다', () => {
  const gs = read('apps-script/Code.gs');
  assert.match(gs, /NOTICE_ARCHIVE_COL_ = 12/);
  // 보관 열은 공지 시트 12번째(archivedAt). noticeList_ 가 읽는 폭과 같아야 한다.
  assert.match(gs, /getRange\(1, 1, end, Math\.min\(NOTICE_ARCHIVE_COL_, sh\.getMaxColumns\(\)\)\)/);
});
