// 저장·반영: 서버가 바쁘면 자동 재시도(api-kit.js), 불러오는 사이 고친 줄은 화면 값 유지(app.js mergeFresh)
const fs = require('fs'), assert = require('assert'), path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  // 1) api-kit: 「잠시 밀렸」 답 → 다시 보내 성공, 다른 오류는 바로 던짐
  let n = 0; const sent = [];
  global.window = { CONFIG: { API_URL: 'https://x' } }; global.localStorage = { accessCode: 'c' };
  global.setTimeout = (f) => f();
  global.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); n++; return { json: async () => n < 3 ? { error: '다른 저장이 진행 중이라 잠시 밀렸어요. 자동으로 다시 시도합니다.', retry: true } : { ok: 1 } }; };
  eval(fs.readFileSync(path.join(root, 'api-kit.js'), 'utf8'));
  assert.deepStrictEqual(await window.apiPost({ action: 'a' }), { ok: 1 }); assert.strictEqual(n, 3); assert.strictEqual(sent[0].code, 'c');
  global.fetch = async () => ({ json: async () => ({ error: '권한이 없습니다' }) });
  await assert.rejects(window.apiPost({ action: 'a' }), /권한/);
  // 2) mergeFresh
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8'), m = src.match(/function mergeFresh[\s\S]*?\n  }\n/);
  const state = { rows: [{ id: 'a', text: '새 값' }, { id: 'new', text: '방금 추가' }] }, saveState = { touched: new Map([['a', 200], ['new', 200], ['gone', 200]]) };
  const mergeFresh = new Function('state', 'saveState', m[0] + 'return mergeFresh;')(state, saveState);
  const out = mergeFresh([{ id: 'a', text: '옛 값' }, { id: 'b', text: 'b' }, { id: 'gone', text: '지운 줄' }], 100);
  assert.deepStrictEqual(out.map(r => r.id + ':' + r.text), ['a:새 값', 'b:b', 'new:방금 추가']);
  assert.strictEqual(mergeFresh([{ id: 'a', text: '서버' }], 300)[0].text, '서버'); // 요청 뒤 고친 게 없으면 서버 값 그대로
  console.log('save-reflect ok');
})().catch(e => { console.error(e); process.exit(1); });
