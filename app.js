(() => {
  const C = window.CONFIG;
  // 메뉴 화면 파일은 처음 열 때 받는다(첫 접속 가볍게). 버전(?v=)은 app.js 를 따라간다
  const VER = new URL(document.currentScript.src).search, LAZY = { ContentHub: ['content-hub'], RevenueHub: ['revenue-model', 'revenue-hub'], MemoHub: ['memo-md', 'memo-hub'], CallsHub: ['calls-hub'], SheetHub: ['sheet-hub'] }, lazyP = {};
  // 첫 화면이 뜬 뒤 한가할 때 메뉴 파일을 미리 받아 둠(실행은 열 때)
  addEventListener('load', () => setTimeout(() => Object.values(LAZY).flat().forEach(f => document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: f + '.js' + VER }))), 8000));
  const hub = g => window[g] ? Promise.resolve(window[g]) : (lazyP[g] ||= LAZY[g].reduce((p, f) => p.then(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f + '.js' + VER; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.append(s); })), Promise.resolve())
    .then(() => window[g], () => { delete lazyP[g]; toast('화면을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요'); }));
  // 상태 코드는 시트에 그대로 저장한다. 옛 이모지 값도 읽을 수 있게 별칭으로 둔다(보류·반복은 시작 전으로 합침).
  const STAT = { todo: { label: '시작 전' }, doing: { label: '진행 중' }, done: { label: '완료' }, check: { label: '확인 필요' } };
  const STATUS_ALIAS = { '🔷': 'todo', '▶️': 'doing', '⭕': 'done', '?': 'check', '⏸️': 'todo', '🔄': 'todo', hold: 'todo', repeat: 'todo' };
  const statusCode = v => STAT[v] ? v : STATUS_ALIAS[v] || 'todo'; // '' 등 미지정은 시작 전으로 표시
  const nextStatus = c => c === 'todo' ? 'doing' : c === 'doing' ? 'done' : c === 'done' ? 'todo' : 'doing';
  const isDone = r => statusCode(r.status) === 'done';
  // 아이콘: Phosphor Icons (MIT, https://phosphoricons.com)
  const ICONS = {"trash": "<path d=\"M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM96,40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96Zm96,168H64V64H192ZM112,104v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Z\"/>", "drag": "<path d=\"M104,60A12,12,0,1,1,92,48,12,12,0,0,1,104,60Zm60,12a12,12,0,1,0-12-12A12,12,0,0,0,164,72ZM92,116a12,12,0,1,0,12,12A12,12,0,0,0,92,116Zm72,0a12,12,0,1,0,12,12A12,12,0,0,0,164,116ZM92,184a12,12,0,1,0,12,12A12,12,0,0,0,92,184Zm72,0a12,12,0,1,0,12,12A12,12,0,0,0,164,184Z\"/>", "sinkdone": "<path d=\"M50.34,117.66a8,8,0,0,1,11.32-11.32L120,164.69V32a8,8,0,0,1,16,0V164.69l58.34-58.35a8,8,0,0,1,11.32,11.32l-72,72a8,8,0,0,1-11.32,0ZM216,208H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z\"/>", "hide": "<path d=\"M53.92,34.62A8,8,0,1,0,42.08,45.38L61.32,66.55C25,88.84,9.38,123.2,8.69,124.76a8,8,0,0,0,0,6.5c.35.79,8.82,19.57,27.65,38.4C61.43,194.74,93.12,208,128,208a127.11,127.11,0,0,0,52.07-10.83l22,24.21a8,8,0,1,0,11.84-10.76Zm47.33,75.84,41.67,45.85a32,32,0,0,1-41.67-45.85ZM128,192c-30.78,0-57.67-11.19-79.93-33.25A133.16,133.16,0,0,1,25,128c4.69-8.79,19.66-33.39,47.35-49.38l18,19.75a48,48,0,0,0,63.66,70l14.73,16.2A112,112,0,0,1,128,192Zm6-95.43a8,8,0,0,1,3-15.72,48.16,48.16,0,0,1,38.77,42.64,8,8,0,0,1-7.22,8.71,6.39,6.39,0,0,1-.75,0,8,8,0,0,1-8-7.26A32.09,32.09,0,0,0,134,96.57Zm113.28,34.69c-.42.94-10.55,23.37-33.36,43.8a8,8,0,1,1-10.67-11.92A132.77,132.77,0,0,0,231.05,128a133.15,133.15,0,0,0-23.12-30.77C185.67,75.19,158.78,64,128,64a118.37,118.37,0,0,0-19.36,1.57A8,8,0,1,1,106,49.79,134,134,0,0,1,128,48c34.88,0,66.57,13.26,91.66,38.35,18.83,18.83,27.3,37.62,27.65,38.41A8,8,0,0,1,247.31,131.26Z\"/>", "todo": "<path d=\"M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Z\"/>", "doing": "<path d=\"M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24ZM40,128a88.1,88.1,0,0,1,88-88V216A88.1,88.1,0,0,1,40,128Z\"/>", "done": "<path d=\"M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm45.66,85.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z\"/>", "check": "<path d=\"M140,180a12,12,0,1,1-12-12A12,12,0,0,1,140,180ZM128,72c-22.06,0-40,16.15-40,36v4a8,8,0,0,0,16,0v-4c0-11,10.77-20,24-20s24,9,24,20-10.77,20-24,20a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-.72c18.24-3.35,32-17.9,32-35.28C168,88.15,150.06,72,128,72Zm104,56A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z\"/>", "carry": "<path d=\"M229.66,157.66l-48,48a8,8,0,0,1-11.32-11.32L204.69,160H128A104.11,104.11,0,0,1,24,56a8,8,0,0,1,16,0,88.1,88.1,0,0,0,88,88h76.69l-34.35-34.34a8,8,0,0,1,11.32-11.32l48,48A8,8,0,0,1,229.66,157.66Z\"/>", "sort": "<path d=\"M224,128a8,8,0,0,1-8,8H128a8,8,0,0,1,0-16h88A8,8,0,0,1,224,128ZM128,72h88a8,8,0,0,0,0-16H128a8,8,0,0,0,0,16Zm88,112H128a8,8,0,0,0,0,16h88a8,8,0,0,0,0-16ZM82.34,42.34,56,68.69,45.66,58.34A8,8,0,0,0,34.34,69.66l16,16a8,8,0,0,0,11.32,0l32-32A8,8,0,0,0,82.34,42.34Zm0,64L56,132.69,45.66,122.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32,0l32-32a8,8,0,0,0-11.32-11.32Zm0,64L56,196.69,45.66,186.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32,0l32-32a8,8,0,0,0-11.32-11.32Z\"/>", "print": "<path d=\"M214.67,72H200V40a8,8,0,0,0-8-8H64a8,8,0,0,0-8,8V72H41.33C27.36,72,16,82.77,16,96v80a8,8,0,0,0,8,8H56v32a8,8,0,0,0,8,8H192a8,8,0,0,0,8-8V184h32a8,8,0,0,0,8-8V96C240,82.77,228.64,72,214.67,72ZM72,48H184V72H72ZM184,208H72V160H184Zm40-40H200V152a8,8,0,0,0-8-8H64a8,8,0,0,0-8,8v16H32V96c0-4.41,4.19-8,9.33-8H214.67c5.14,0,9.33,3.59,9.33,8Zm-24-52a12,12,0,1,1-12-12A12,12,0,0,1,200,116Z\"/>", "reload": "<path d=\"M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z\"/>", "x": "<path d=\"M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z\"/>", "more": "<path d=\"M140,128a12,12,0,1,1-12-12A12,12,0,0,1,140,128Zm56-12a12,12,0,1,0,12,12A12,12,0,0,0,196,116ZM60,116a12,12,0,1,0,12,12A12,12,0,0,0,60,116Z\"/>"};
  const icon = (name, size = 20, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 256 256" width="${size}" height="${size}" fill="currentColor" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
  const statusIcon = c => icon(c, 20, 'sti sti-' + c);
  const TASK_SECTIONS = [ // 예전 L/R 두 칸(진행/완료)은 한 목록으로 합침. 시트의 열 값은 그대로 둔다
    { key: '주간고정', L: '주간고정' },
    { key: '데일리고정', L: '데일리 고정업무' },
    { key: '배치예정', L: '업무 배치 예정' },
    { key: '팔로업', L: '팔로업 리스트' },
    { key: '변동업무', L: '변동업무' },
    { key: '릴스업무', L: '릴스 업무' },
  ];
  const TASK_KEYS = new Set(TASK_SECTIONS.map(s => s.key));
  const isTaskSec = sec => TASK_KEYS.has(sec) || String(sec).startsWith('카드:'); // 기본 업무 칸 + 직접 만든 카드
  const mySections = () => TASK_SECTIONS.filter(s => s.key !== '릴스업무'); // 릴스는 칸 대신 위쪽 릴스 보드로(시트의 릴스업무 행은 완료 업무 기록으로 계속 쓴다)
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const state = { sharedAnchor: null, sharedMode: localStorage.sharedMode === 'month' ? 'month' : 'week', sharedCollapsed: localStorage.sharedCollapsed ? localStorage.sharedCollapsed === '1' : null, shared: [], person: (C.PEOPLE.find(p => p.name === localStorage.person && !p.director) || C.PEOPLE.find(p => p.name === C.DEFAULT_PERSON) || C.PEOPLE[0]).name, rows: [], dates: [], sel: null, view: 'daily', collapse: localStorage.collapse === '1', expanded: new Set(), calendar: null, team: {}, tags: {}, deletedTags: [], leaves: [], leaveMode: '', selected: new Set(), sharedCat: '', sharedTab: (() => { try { return localStorage.sharedTab || '변동'; } catch { return '변동'; } })(), reelPlan: [], dir: { tasks: [], me: '' }, sharedTasksOpen: (() => { try { return localStorage.sharedTasksOpen !== '0'; } catch { return true; } })(), calWho: (() => { try { return localStorage.calWho || ''; } catch { return ''; } })(), doneLast: localStorage.doneSort !== 'keep' };

  /* ---------- utils ---------- */
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const shiftDate = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const fmtDate = s => { const d = new Date(s + 'T00:00:00'); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()} (${WD[d.getDay()]})`; };
  const todayKst = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10); // 기기 시간대와 무관하게 한국 날짜
  const DIRECTOR_WHO = '원장님';
  const disp = n => (typeof state !== 'undefined' && (state.staff || []).find(x => x.name === n)?.alias) || C.PEOPLE.find(p => p.name === n)?.label || n; // 화면 표시 이름: 본인이 정한 별칭 → 기본 표시명 → 본명
  const isDirector = () => !!C.PEOPLE.find(p => p.name === state.person)?.director;
  const isWorkday = d => { const wd = new Date(d + 'T00:00:00Z').getUTCDay(); return wd !== 0 && (wd !== 6 || isDirector()) && !state.holidays[d]; }; // 마케터 월~금, 원장님 월~토
  function workDates(n) { // 기준일(기본 오늘, 날짜 고르기로 바꿈) + 이전 근무일(월~금, 공휴일 제외)
    const out = [state.dayAnchor && state.dayAnchor < todayKst() ? state.dayAnchor : todayKst()]; let d = out[0];
    while (out.length < n) { d = shiftDate(d, -1); if (isWorkday(d)) out.push(d); }
    return out.reverse();
  }
  const newId = date => `${date.replace(/-/g, '')}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const $ = id => document.getElementById(id);
  // 입력 중 보호: 글을 쓰는 동안(편집 칸에 커서) 뒤에서 오는 화면 다시 그리기는 미뤘다가, 칸에서 나오면 한 번에 반영
  const isTyping = () => { const a = document.activeElement; return !!a && (a.isContentEditable || a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|url|email|tel|number|)$/i.test(a.getAttribute('type') || ''))); };
  const idleQueue = new Map();
  const whenIdle = (key, fn) => { if (!isTyping()) return fn(); idleQueue.set(key, fn); };
  document.addEventListener('focusout', () => setTimeout(() => { if (isTyping() || !idleQueue.size) return; const fns = [...idleQueue.values()]; idleQueue.clear(); fns.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }, 0));
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const toTime = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  // 확인 창: 화면 가운데, 뒤는 살짝 어둡게. confirm() 대신 (Enter=확인, Esc=취소)
  function ask(msg, { ok = '확인', danger = false, title = '' } = {}) {
    return new Promise(res => {
      const d = el(`<dialog class="ask-dlg" aria-labelledby="askT"><h2 id="askT">${esc(title || msg.split('\n')[0])}</h2>${title || msg.includes('\n') ? `<p>${esc(title ? msg : msg.split('\n').slice(1).join('\n'))}</p>` : ''}<div class="ask-acts"><button type="button" data-v="0">${/취소/.test(ok) ? '닫기' : '취소'}</button><button type="button" data-v="1" class="${danger ? 'danger-fill' : 'primary'}">${esc(ok)}</button></div></dialog>`);
      let v = false; d.onclick = e => { const b = e.target.closest('[data-v]'); if (b) { v = b.dataset.v === '1'; d.close(); } else if (e.target === d) d.close(); };
      d.onclose = () => { d.remove(); res(v); };
      document.body.append(d); d.showModal(); d.querySelector('[data-v="1"]').focus();
    });
  }
  window.ask = ask; window.toast = toast;
  // 모바일 서랍 메뉴(좌상단 버튼·가장자리 스와이프)는 gestures.js
  // 공통 알림(토스트): toast(글) · toast.busy(글) → { update, done, fail } 진행 중 스피너 · toast.err(글) 오류(흔들림). 오류 문구는 자동으로 오류 모양
  const TOAST_ERR = /권한|오류|실패|못했|못 했|없습니다|없어요\.?$|확인해 주세요|error|failed|timed out|다시 시도/i;
  function toast(msg, action, kind) { // action: { label, ms, run } → 되돌리기 같은 버튼
    msg = String(msg ?? ''); if (/unauthorized/.test(msg)) return; // 코드가 틀리면 코드 입력 창이 대신 뜬다
    kind = kind || (TOAST_ERR.test(msg) && !/했어요$|했습니다$/.test(msg) ? 'err' : '');
    const t = $('appToast'); clearTimeout(toast.t); t.className = 'toast' + (kind ? ' t-' + kind : '');
    t.innerHTML = `${kind ? `<i class="t-ic" aria-hidden="true"></i>` : ''}<span>${esc(msg)}</span>`; t.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    void t.offsetWidth; t.classList.add('t-in');
    if (action) { const b = el(`<button type="button">${esc(action.label)}</button>`); b.onclick = () => { clearTimeout(toast.t); t.classList.add('hidden'); action.run(); }; t.append(b); }
    if (kind !== 'busy') toast.t = setTimeout(() => t.classList.add('hidden'), action?.ms || (kind === 'err' ? 4000 : 2500));
  }
  toast.err = m => toast(m, null, 'err');
  toast.busy = m => { toast(m, null, 'busy'); let over = false; const t = $('appToast');
    return { update: x => { if (!over) t.querySelector('span').textContent = x; }, done: x => { over = true; x ? toast(x, null, 'ok') : t.classList.add('hidden'); }, fail: x => { over = true; toast(x || '문제가 생겼어요. 다시 시도해 주세요', null, 'err'); } }; };

  /* ---------- api (Apps Script) ---------- */
  // 접속 코드: 사람별로 1회 입력해 브라우저에 저장. 서버가 거부하면 다시 묻는다.
  const accessCode = () => { try { return localStorage.accessCode || ''; } catch { return ''; } };
  function askCode(message) {
    if (window.Login) return window.Login.show(message); // 구글 로그인 + 가입 신청 화면(login.js)
    if (document.getElementById('codeDlg')) return;
    const d = el(`<dialog id="codeDlg" class="code-dlg" aria-labelledby="codeTitle"><form method="dialog"><h2 id="codeTitle">접속 코드</h2><p>${esc(message)}</p><input id="codeInput" type="password" autocomplete="current-password" aria-label="접속 코드" required><button class="primary">확인</button></form></dialog>`);
    document.body.append(d);
    d.querySelector('form').onsubmit = () => { localStorage.accessCode = d.querySelector('#codeInput').value.trim(); location.reload(); };
    d.addEventListener('cancel', e => e.preventDefault()); // 코드 없이 닫지 않음
    d.showModal();
  }
  const checkAuth = j => { if (j.error === 'unauthorized') askCode(accessCode() ? '코드가 맞지 않습니다. 다시 입력해 주세요.' : '팀에서 받은 접속 코드를 입력해 주세요.'); };
  const saveState = { busy: 0, failed: new Map(), at: null, touched: new Map() }; // touched: id → 마지막으로 고치거나 지운 시각(불러오는 중 고친 칸이 옛 값으로 덮이지 않게)
  const api = {
    async get(params, ms = 0) { // ms: 그 시간 안에 답이 없으면 포기(첫 화면이 서버를 무한정 기다리지 않게)
      if (!params.action && params.from && window.sbRows && !api.sbOff) { // 일간보고·공용 캘린더 행: Supabase 읽기 사본에서 바로(실패하면 아래 Apps Script로)
        try { return { rows: await window.sbRows(params.who || state.person, params.from, params.to || params.from) }; }
        catch (e) { if (/꺼짐|준비 전|라이브러리/.test(e.message)) api.sbOff = true; console.warn('Supabase 읽기 실패 → 시트로', e.message); }
      }
      const u = new URL(C.API_URL);
      Object.entries({ code: accessCode(), who: state.person, ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
      const j = await (await fetch(u, ms ? { signal: AbortSignal.timeout(ms) } : {})).json();
      checkAuth(j); if (j.error) throw new Error(j.error);
      return j;
    },
    // 여러 조회를 한 번의 요청으로(서버 action=multi). 옛 서버면 따로따로 보낸다. 각 결과는 실패해도 { error } 로 돌아온다
    async many(list, ms = 0) {
      if (!api.sbOff && list.every(q => !q.action && q.from)) return Promise.all(list.map(q => api.get(q, ms).catch(e => ({ error: e.message })))); // 행 조회만이면 Supabase로 각각(빠름)
      try { const j = await api.get({ action: 'multi', q: JSON.stringify(list) }, ms); if (Array.isArray(j.results) && j.results.length === list.length) return j.results; } catch (e) { if (e.name === 'TimeoutError') throw e; }
      return Promise.all(list.map(q => api.get(q, ms).catch(e => ({ error: e.message }))));
    },
    async post(body) { // text/plain body → CORS preflight 없이 Apps Script 로 전달. 진행 중·마지막 저장 시각은 상단 저장 표시에
      const read = ['list', 'events', 'imgGet'].includes(body.op) || ['price', 'leaveLog', 'trialSync'].includes(body.action) || body.action === 'generate' && !body.force; // 조회는 「저장 중」에 넣지 않음
      if (!read) { saveState.busy++; paintSave(); }
      try {
        const j = await window.apiPost({ code: accessCode(), who: state.person, ...body }).catch(e => { checkAuth({ error: e.message }); throw e; }); // 서버가 바쁘면 자동 재시도(api-kit.js)
        if (!read) saveState.at = new Date(); return j;
      } finally { if (!read) { saveState.busy--; paintSave(); } }
    },
  };
  // 저장: 네트워크가 끊기거나 서버가 잠깐 바쁘면 두 번까지 자동 재시도(같은 id로 덮어써서 중복 없음)
  const NET_ERR = /Failed to fetch|NetworkError|Load failed|잠시 밀렸/i;
  const save = (rows, who = state.person) => { const t = Date.now(); rows.forEach(r => saveState.touched.set(r.id, t)); keepRows(who); const go = n => api.post({ action: 'upsert', rows, who }).then(j => { rows.forEach(r => saveState.failed.delete(r.id)); paintSave(); return j; }).catch(e => {
    if (n < 2 && NET_ERR.test(e.message)) return new Promise(r => setTimeout(r, 1500 * (n + 1))).then(() => go(n + 1));
    rows.forEach(r => saveState.failed.set(r.id, { r, who })); paintSave(); // Ctrl+S 또는 상단 표시를 누르면 다시 보냄
    toast('저장 실패: ' + (NET_ERR.test(e.message) ? '서버가 잠시 응답하지 않아요. Ctrl+S 로 다시 저장해 주세요.' : e.message)); }); return go(0); };
  // 저장 상태: 저장 중 / 실패 n건 / 저장됨 시각. Ctrl+S = 편집 중인 칸 확정 + 실패분 재전송 + 메모 저장
  function paintSave() {
    const b = $('saveState'); if (!b) return; const n = saveState.failed.size, t = saveState.at;
    b.className = 'save-state' + (n ? ' bad' : saveState.busy ? ' busy' : '');
    b.textContent = n ? `저장 실패 ${n}건 · 다시 저장` : saveState.busy ? '저장 중…' : t ? `저장됨 ${pad(t.getHours())}:${pad(t.getMinutes())}` : '저장됨';
    b.title = n ? '눌러서(또는 Ctrl+S) 다시 저장' : 'Ctrl+S 로 바로 저장';
    if (b.parentNode !== (n ? document.querySelector('.topbar') : $('toolMenu'))) placeSave();
  }
  async function manualSave() {
    const a = document.activeElement; if (a && (a.isContentEditable || /^(INPUT|TEXTAREA)$/.test(a.tagName)) && !a.closest('.mm-float')) a.blur(); // 고치던 칸 확정(저장은 blur 에서)
    const jobs = [window.MemoHub?.leave?.()];
    const byWho = {}; saveState.failed.forEach(({ r, who }) => (byWho[who] ||= []).push(r));
    Object.entries(byWho).forEach(([who, rows]) => jobs.push(save(rows, who)));
    await Promise.allSettled(jobs);
    for (let i = 0; i < 100 && saveState.busy > 0; i++) await new Promise(r => setTimeout(r, 150)); // 보내는 중인 저장이 끝날 때까지(최대 15초)
    toast(saveState.failed.size ? `저장 실패 ${saveState.failed.size}건이 남아 있어요. 잠시 후 다시 Ctrl+S 를 눌러 주세요.` : saveState.busy ? '아직 저장 중이에요. 잠시 뒤 다시 확인해 주세요.' : '모두 저장했어요');
  }
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's') { e.preventDefault(); e.stopPropagation(); manualSave(); } }, true); // 브라우저 '페이지 저장' 대신
  document.getElementById('saveState').onclick = manualSave;
  addEventListener('beforeunload', e => { if (saveState.busy || saveState.failed.size) { e.preventDefault(); e.returnValue = ''; } }); // 저장 전 닫기 경고
  const removeIds = (ids, who = state.person) => (ids.forEach(k => saveState.touched.set(String(k).split('|').pop(), Date.now())), keepRows(who), api.post({ action: 'delete', ids, who }).catch(e => toast('삭제 실패: ' + e.message)));

  // 되돌리기(Ctrl+Z): 추가·수정·삭제·순서 이동·하위 업무를 최근 50개까지. 한 번의 동작에서 생긴 변경은 한 묶음으로
  const undoStack = []; let undoGroup = null, undoing = false;
  function record(label, fn) {
    if (undoing) return;
    if (!undoGroup) { undoGroup = { label, fns: [] }; undoStack.push(undoGroup); if (undoStack.length > 50) undoStack.shift(); setTimeout(() => { undoGroup = null; }, 0); }
    undoGroup.fns.push(fn);
  }
  function undo() {
    const g = undoStack.pop(); if (!g) return toast('되돌릴 작업이 없어요');
    undoing = true; try { g.fns.slice().reverse().forEach(f => f()); } finally { undoing = false; }
    render(); toast(`되돌렸어요 · ${g.label}`);
  }
  addEventListener('keydown', e => { // 입력칸 안에서는 브라우저 기본(글자 되돌리기)
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
    const a = document.activeElement; if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    if (document.querySelector('dialog[open]') || !$('memoFloat').hidden && $('memoFloat').contains(a)) return;
    e.preventDefault(); undo();
  });
  // 체험단)·리얼모델) 업무에 1600 같은 시각이 있으면 바로 타임라인 1시간 블록 (서버 하루 1번 동기화를 기다리지 않음, 같은 원본id로 중복 방지)
  function trialTimeline(r) {
    if (r._who || r.section !== '변동업무' || !/^(체험단|리얼모델|인플루언서)\)/.test(r.text || '')) return;
    const m = r.text.match(/(?:^|\s)(\d{1,2})(\d{2})(?=\s|$)/), h = m && +m[1], mi = m && +m[2]; if (!m || h > 22 || mi > 59) return;
    if (state.rows.some(x => x.section === '타임라인' && x.origin === 'tl-' + r.id)) return;
    addRow({ date: r.date, section: '타임라인', start: `${pad(h)}:${pad(mi)}`, end: `${pad(h + 1)}:${pad(mi)}`, text: r.text, origin: 'tl-' + r.id });
    toast(`${pad(h)}:${pad(mi)} 타임라인에 넣었어요`); if (r.date === state.sel) setTimeout(renderTimeline, 0);
  }
  function addRow(o) {
    if (!(o.text || '').trim()) return null;
    if (!o._who && o.date === dayRoll.now && state.sel === o.date && o.date < todayKst()) o = { ...o, date: todayKst() }; // 자정 전부터 쓰던 글을 날짜가 바뀐 뒤 넣으면 오늘 보고서로
    const r = { id: newId(o.date), status: '', col: '', text: '', start: '', end: '', ...o };
    (r._who ? state.shared : state.rows).push(r); save([r], r._who);
    record('추가', () => { const k = r._who ? 'shared' : 'rows'; state[k] = state[k].filter(x => x !== r); removeIds([r.date + '|' + r.id], r._who); });
    trialTimeline(r);
    // 주간고정을 이번 주 지난 날짜에 뒤늦게 넣으면, 같은 주의 그 뒤 날짜(오늘까지)에도 함께 넣는다
    const today = todayKst();
    if (r.section === '주간고정' && !o._wk && r.date < today && weekStart(r.date) === weekStart(today)) {
      const later = state.dates.filter(d => d > r.date && d <= today && weekStart(d) === weekStart(r.date) && !state.rows.some(x => x.date === d && x.section === '주간고정' && x.text === r.text));
      later.forEach(d => addRow({ ...o, date: d, origin: r.id, _wk: true }));
      if (later.length) toast(`이번 주 ${later.map(d => +d.slice(8) + '일').join('·')}에도 함께 넣었어요`);
    }
    return r; // _who='공통' 이면 공통 시트
  }
  function updateRow(r, patch) { const prev = Object.fromEntries(Object.keys(patch).map(k => [k, r[k]])); record('수정', () => { Object.assign(r, prev); save([r], r._who); planRename(r); }); Object.assign(r, patch); save([r], r._who); if ('text' in patch || 'section' in patch) trialTimeline(r); if ('text' in patch && prev.text !== r.text) planRename(r); }
  // 영상 기획(plan:행)과 연결된 행의 제목을 바꾸면 → 영상 기획 시트(콘텐츠 스튜디오) + 원장님 워크시트·릴스 담당자 보고서의 같은 영상 제목도 함께
  function planRename(r) {
    const plan = (['col', 'start', 'end'].map(k => String(r[k] || '').match(/^plan:(\d+)$/)).find(Boolean) || [])[1]; if (!plan || !String(r.text).trim()) return;
    const title = String(r.text).trim(), p = (state.reelPlan || []).find(x => String(x.row) === plan); if (p) p.title = title;
    api.post({ action: 'planRename', row: plan, title, owner: C.REELS_OWNER || '' }).then(() => { if (window.ContentHub?.invalidate) window.ContentHub.invalidate(); toast('콘텐츠 스튜디오·연결된 보고서의 영상 제목도 바꿨어요'); }).catch(e => toast('영상 기획 제목 반영 실패: ' + e.message));
  }
  const deleteRow = r => deleteRows([r]);
  // 완료일을 앞 날짜로 고치면 그날 보고서로 옮긴다: 그날 같은 업무(원본id)가 있으면 그 행을 완료로, 이후 날짜로 이어진 사본은 지움(서버 휴지통 14일)
  // shortcut: Ctrl+Z 로는 되돌리지 않음(휴지통에서 복구), 필요해지면 undo 묶음에 넣기
  async function moveDoneTo(r, d) {
    const key = r.origin || r.id, KID = ['하위업무', '프로젝트'];
    let rows; try { rows = (await api.get({ who: state.person, from: d, to: r.date })).rows; } catch (e) { return toast('옮기기 실패: ' + e.message); }
    const same = rows.filter(x => (x.origin || x.id) === key && x.id !== r.id && !KID.includes(x.section) && x.section !== '타임라인');
    const target = same.find(x => x.date === d), between = same.filter(x => x.date > d && x.date < r.date);
    const kidsOf = id => [...rows, ...state.rows].filter((x, i, a) => x.col === id && KID.includes(x.section) && a.findIndex(y => y.id === x.id) === i);
    const myKids = kidsOf(r.id), gone = [...between, ...between.flatMap(x => kidsOf(x.id))], put = [];
    if (target) {
      put.push({ ...target, status: 'done', completed: d, section: placeFor(target, 'done') });
      kidsOf(target.id).forEach(k => { const m = myKids.find(c => (c.origin || c.id) === (k.origin || k.id)); if (m && (m.status !== k.status || m.completed !== k.completed)) put.push({ ...k, status: m.status, completed: m.completed || '' }); });
      gone.push(r, ...myKids);
    } else {
      const moved = [r, ...myKids].map(x => ({ ...x, date: d, ...(x === r && { completed: d }) }));
      if (d.slice(0, 7) !== r.date.slice(0, 7)) gone.push(r, ...myKids); // 월 탭이 바뀌면 옛 탭에서 지우고 새 탭에 저장
      put.push(...moved);
    }
    state.rows = state.rows.filter(x => !gone.some(g => g.id === x.id) && !put.some(p => p.id === x.id));
    if (gone.length) await removeIds(gone.map(x => x.date + '|' + x.id));
    await save(put.map(({ _who, ...x }) => x));
    toast(`${d.slice(5).replace('-', '/')} 보고서로 옮겼습니다 (완료일 ${d.slice(5).replace('-', '/')})`); render(); loadDone();
  }
  // 화면에서 바로 빼고 5초 뒤 시트에서 지운다(서버가 휴지통에 14일 보관). 되돌리기를 누르면 시트는 건드리지 않는다.
  // shortcut: 5초 안에 창을 닫으면 삭제가 전송되지 않아 항목이 남음(안전한 쪽)
  function deleteRows(list) {
    const related = state.rows.filter(x => ['프로젝트', '하위업무'].includes(x.section) && list.some(r => NESTABLE.has(r.section) && x.col === r.id));
    if (related.some(x => x.section === '하위업무') && !list._ok) { ask('하위 업무도 함께 삭제할까요?', { ok: '삭제', danger: true }).then(ok => { if (ok) { list._ok = true; deleteRows(list); render(); } }); return; }
    const gone = [...list, ...related], snap = { rows: [...state.rows], shared: [...state.shared] };
    state.rows = state.rows.filter(x => !gone.includes(x)); state.shared = state.shared.filter(x => !gone.includes(x));
    state.selected.clear();
    let fired = false, restored = false;
    const timer = setTimeout(() => { fired = true;
      const mine = gone.filter(x => !x._who), shared = gone.filter(x => x._who);
      if (mine.length) removeIds(mine.map(x => x.date + '|' + x.id));
      if (shared.length) removeIds(shared.map(x => x.date + '|' + x.id), shared[0]._who);
    }, 5000);
    const restore = () => { if (restored) return; restored = true;
      clearTimeout(timer);
      state.rows = [...state.rows, ...snap.rows.filter(x => gone.includes(x))]; state.shared = [...state.shared, ...snap.shared.filter(x => gone.includes(x))];
      state.rows.sort((a, b) => snap.rows.indexOf(a) - snap.rows.indexOf(b));
      if (fired) { const mine = gone.filter(x => !x._who), sh = gone.filter(x => x._who); if (mine.length) save(mine); if (sh.length) save(sh, sh[0]._who); } // 이미 지워졌으면 다시 저장
    };
    record(list.length > 1 ? `${list.length}개 삭제` : '삭제', restore);
    toast(list.length > 1 ? `${list.length}개 삭제했습니다` : '삭제했습니다', { label: '되돌리기', ms: 5000, run: () => {
      restore(); undoStack.splice(undoStack.findIndex(g => g.fns.includes(restore)) >>> 0, 1); render();
    } });
  }

  const ord = r => Number(r.order) || Infinity; // 순서 없는 행은 기존 순서대로 뒤에
  // '후순위' 칸은 선순위로 옮기지 않은 변동업무 전부(예전 행·새로 들어온 행 포함)
  const rowsFor = (date, section, col) => state.rows.filter(r => r.date === date && r.section === section && (col === undefined || r.col === col || (col === '후순위' && r.col !== '선순위'))).sort((a, b) => ord(a) - ord(b));
  // 같은 칸에 행이 여러 개면(과거 시트 흔적) 첫 행에 합쳐 저장한다
  function setCellText(date, section, col, text) {
    const rs = rowsFor(date, section, col);
    if (rs[0]) { updateRow(rs[0], { text }); rs.slice(1).forEach(deleteRow); }
    else addRow({ date, section, col, text });
  }
  const cellText = (date, section, col) => rowsFor(date, section, col).map(r => r.text).filter(Boolean).join('\n');

  /* ---------- report ---------- */
  function sec(title, ...nodes) { const s = el(`<section class="sec"><h3>${esc(title)}</h3></section>`); nodes.forEach(n => s.append(n)); return s; }
  function foldable(s, key, count, start = false) { // 카드 제목 줄을 접기·펼치기 버튼으로(공통 업무와 같은 모양). 접은 상태는 이 기기에 기억
    const h = s.querySelector('h3'), keep = [...h.querySelectorAll('button')], n = h.querySelector('.sec-count'); count ||= n?.textContent; n?.remove(); keep.forEach(x => x.remove());
    const b = el(`<button type="button" class="sec-toggle">${esc(h.textContent.trim())}${count ? ` <small class="sec-count">${count}</small>` : ''}<span class="chev" aria-hidden="true"></span></button>`);
    const set = shut => { s.classList.toggle('folded', shut); b.setAttribute('aria-expanded', !shut); b.lastChild.textContent = shut ? '펼치기' : '접기'; };
    let shut = start; try { shut = localStorage[key] ? localStorage[key] === '1' : start; } catch {}
    b.onclick = () => { shut = !shut; try { localStorage[key] = shut ? '1' : '0'; } catch {} set(shut); };
    set(shut); h.replaceChildren(b, ...keep);
  }
  function textarea(cls, value, onSave, ph) {
    const t = el(`<textarea class="${cls}" aria-label="${esc(ph || '내용')}" placeholder="${esc(ph || '')}"></textarea>`); t.value = value;
    t.onchange = () => onSave(t.value); autosize(t); t.oninput = () => autosize(t); return t;
  }
  function autosize(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }

  const CAT_RE = /^[^\p{L}(]*?(\p{L}[^\s()]{0,11})\)\s*/u; // '(화)' 같은 날짜 괄호는 태그로 보지 않음 // 앞 장식 기호 + 12자 이내 분류 + ')'
  // 원장님 숙제 한 줄: 내부 촬영 리스트와 같은 방식(제목 바로 고치기 · 🔗 링크 · 완료일 · ⋯ 메뉴). 영상 기획과 연결된 숙제는 촬영 표시도 같이
  function hwRow(r) {
    const plan = String(r.end).startsWith('plan:') ? String(r.end).slice(5) : '', p = state.reelPlan.find(x => String(x.row) === plan);
    if (!r.start && /^https?:/.test(p?.ref || '')) r.start = p.ref; // 기획 시트 레퍼런스를 링크로(고치면 이 행에 저장)
    const setSt = code => { const was = isDone(r); setStatus(r, code); if (was !== (code === 'done')) plan ? homeworkShot({ row: plan, title: r.text, ref: p?.ref || r.start || '' }, code === 'done') : reelShotSync(r, code === 'done'); };
    const row = el(`<div class="row hw-row${isDone(r) ? ' done' : ''}" data-id="${esc(r.id)}"></div>`);
    row.append(dragHandle(r), statusButton(r, setSt));
    row.append(editTitle(r.text, v => updateRow(r, { text: v })), linkBtn(r, 'start'));
    if (isDone(r)) row.append(doneDate(r));
    const del = el(`<button class="del" title="메뉴" aria-label="업무 메뉴: 상태 변경, 삭제" aria-haspopup="menu">${icon('more', 18)}</button>`);
    del.onclick = () => statusMenu(del, statusCode(r.status), setSt, () => { deleteRow(r); render(); }); row.append(del);
    return row;
  }
  // 제목 바로 고치기(내부 촬영 리스트와 같은 방식): 누르면 편집, Enter 저장, Esc 취소
  function editTitle(text, save, opts = {}) {
    const tx = el('<div class="tx" role="textbox" aria-label="업무 내용" contenteditable="plaintext-only"></div>'); tx.textContent = text;
    if (opts.selectAll) tx.onfocus = () => requestAnimationFrame(() => getSelection().selectAllChildren(tx));
    tx.onblur = () => { const v = tx.textContent.trim(); if (!v) { tx.textContent = text; return; } if (v !== text) { text = v; save(v); } };
    tx.onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); tx.blur(); } if (e.key === 'Escape') { tx.textContent = text; tx.blur(); } };
    tx.ondragstart = e => e.preventDefault();
    return tx;
  }
  function doneDate(r) {
    const c = String(r.completed || r.date).slice(0, 10), dd = el(`<label class="done-date" title="완료일 수정">${c.slice(5).replace('-', '/')}<input type="date" value="${c}" max="${todayKst()}" aria-label="완료일 수정"></label>`);
    dd.querySelector('input').onchange = e => { const v = e.target.value; if (!v) return; updateRow(r, { completed: v }); toast(`완료일을 ${v.slice(5).replace('-', '/')}로 바꿨습니다`); render(); loadDone(); };
    return dd;
  }
  // '분류) 내용' → 칩 + 내용 (업무 행·팔로업 프로젝트 제목 공통)
  function paintCat(r, chip, tx) { const m0 = r.text.match(CAT_RE), m = m0 && !state.deletedTags.some(t => t.tag === m0[1]) ? m0 : null, rest = m && r.text.slice(m[0].length); chip.hidden = !rest; if (m) chip.dataset.tag = m[1]; chip.textContent = rest ? tagLabel(m[1]) : ''; chip.style.cssText = rest ? tagStyle(m[1]) : ''; chip.title = rest ? (state.tags[m[1]]?.desc || '') : ''; tx.textContent = rest || r.text; }
  // 행 링크: 링크가 있으면 아이콘(누르면 새 탭), 옆 ✎로 수정. 없으면 + 아이콘으로 넣기. 값은 행의 '종료' 칸(end)에 저장
  const LINK_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.6 11.4a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1"/><path d="M11.4 8.6a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1"/></svg>';
  function linkBtn(r, key = 'end') { // 숙제 행은 end 에 기획 행 표시가 있어 start 에 저장
    const w = el('<span class="row-link"></span>');
    const paint = () => { const u = r[key] || '', ok = /^https?:\/\//i.test(u);
      w.innerHTML = ok ? `<a class="rl-open" href="${esc(u)}" target="_blank" rel="noopener" title="${esc(u)}" aria-label="${esc(r.text)} 링크 열기">${LINK_SVG}</a>${readOnly() ? '' : `<button type="button" class="rl-edit" aria-label="${esc(r.text)} 링크 수정" title="링크 수정">✎</button>`}`
        : readOnly() ? '' : `<button type="button" class="rl-add" aria-label="${esc(r.text)} 링크 넣기" title="링크 넣기">${LINK_SVG}<small aria-hidden="true">+</small></button>`; };
    paint();
    w.onclick = e => { const b = e.target.closest('.rl-edit,.rl-add'); if (b) { e.preventDefault(); linkPop(b, r, paint, key); } };
    return w;
  }
  function linkPop(anchor, r, done, key = 'end') {
    document.querySelector('.link-pop')?.remove();
    const pop = el(`<form class="link-pop" role="dialog" aria-label="링크" novalidate><input type="text" inputmode="url" autocomplete="off" placeholder="https:// 링크 붙여넣기" value="${esc(/^https?:/i.test(r[key] || '') ? r[key] : '')}" aria-label="링크 주소"><div class="lp-acts">${/^https?:/i.test(r[key] || '') ? '<button type="button" class="danger" data-del>삭제</button>' : ''}<button type="button" data-x>취소</button><button class="primary">저장</button></div></form>`);
    const inp = pop.querySelector('input'), close = () => { pop.remove(); removeEventListener('pointerdown', off, true); }, off = e => { if (!pop.contains(e.target)) close(); };
    const put = v => { updateRow(r, { [key]: v }); done(); close(); toast(v ? '링크를 저장했어요' : '링크를 지웠어요'); };
    pop.onsubmit = e => { e.preventDefault(); let v = inp.value.trim(); if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v; try { if (v) new URL(v); } catch { return toast('링크 주소가 올바르지 않아요'); } put(v); };
    pop.querySelector('[data-x]').onclick = close; pop.querySelector('[data-del]')?.addEventListener('click', () => put(''));
    pop.onkeydown = e => { if (e.key === 'Escape') close(); };
    document.body.append(pop); const b = anchor.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(innerWidth - 320, b.right - 300)) + 'px'; pop.style.top = (b.bottom + 6 + scrollY) + 'px';
    setTimeout(() => addEventListener('pointerdown', off, true), 0); inp.focus(); inp.select();
  }
  // 직접 만든 카드 항목 반복: 열(col) 칸에 rep:d(매일) / rep:w(매주). 완료해도 다음 날·다음 주에 시작 전으로 다시 나온다(서버 생성)
  const CARD_REP = { 'rep:d': '매일', 'rep:w': '매주' };
  const repeatMenu = r => [['rep:d', '↻ 매일 반복'], ['rep:w', '↻ 매주 반복']].filter(([k]) => r.col !== k).map(([k, label]) => ({ label, run: () => { updateRow(r, { col: k }); toast(`${CARD_REP[k]} 반복으로 정했습니다`); render(); } }))
    .concat(CARD_REP[r.col] ? [{ label: '반복 끄기', run: () => { updateRow(r, { col: '' }); toast('반복을 껐습니다'); render(); } }] : []);
  function itemRow(r, opts = {}) {
    if (NESTABLE.has(r.section) && isProject(r)) return projectCard(r);
    if (r.section === '원장님숙제') return hwRow(r);
    const row = el(`<div class="row${isDone(r) ? ' done' : ''}" data-id="${esc(r.id)}"></div>`);
    if (isTaskSec(r.section) || r.section === '원장님리스트' || r.section === '원장님숙제') row.append(dragHandle(r));
    else if ((r.section === '공통업무' || r.section === '공통반복') && !isDirector()) { const h = el(`<button type="button" class="drag" aria-label="${esc(r.text)} 캘린더로 끌기" title="끌어서 캘린더 날짜에 놓으면 일정으로 등록">${icon('drag', 16)}</button>`); h.onpointerdown = e => startCalDrag(e, row, r); row.append(h); }
    if (!opts.noStatus) row.append(statusButton(r, code => setStatus(r, code)));
    // '분류) 내용' 은 칩으로 보여주기만 하고, 편집할 때는 원문 전체를 그대로 보여준다
    const tx = el(`<div class="tx" role="textbox" aria-label="업무 내용" contenteditable="plaintext-only"></div>`), chip = el('<span class="cat" hidden></span>');
    const paint = () => paintCat(r, chip, tx);
    paint();
    tx.onfocus = () => { chip.hidden = true; tx.textContent = r.text; };
    tx.onblur = () => { const v = tx.textContent.trim(); if (!v) { deleteRow(r); render(); return; } if (v !== r.text) updateRow(r, { text: v }); paint(); };
    tx.onkeydown = e => {
      if (e.isComposing) return; // 한글 조합 중 Enter·Esc 는 무시
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); tx.blur(); }
      if (e.key === 'Escape') { tx.textContent = r.text; tx.blur(); } // 편집 취소
    };
    const del = opts.noStatus ? el(`<button class="del" title="삭제" aria-label="삭제">${icon('x', 14)}</button>`) : el(`<button class="del" title="메뉴" aria-label="업무 메뉴: 상태 변경, 삭제" aria-haspopup="menu">${icon('more', 18)}</button>`);
    del.onclick = () => opts.noStatus ? (deleteRow(r), render()) : statusMenu(del, statusCode(r.status), code => setStatus(r, code), () => { deleteRow(r); render(); }, r.section === '공통업무' ? [{ label: '↻ 반복 업무로 옮기기', run: () => { updateRow(r, { section: '공통반복' }); toast('반복 업무로 옮겼습니다'); render(); } }] : r.section === '공통반복' ? [{ label: '→ 변동 업무로 옮기기', run: () => { updateRow(r, { section: '공통업무' }); toast('변동 업무로 옮겼습니다'); render(); } }] : String(r.section).startsWith('카드:') ? repeatMenu(r) : []);
    row.append(chip, tx);
    if (String(r.section).startsWith('카드:')) { // 직접 만든 카드: 반복 표시 · 항목 메모(시작 칸에 저장, 링크는 종료 칸)
      const rp = CARD_REP[r.col]; if (rp) row.append(el(`<span class="rep-badge" title="${rp} 반복: 다음 ${rp === '매일' ? '근무일' : '주'}에 시작 전으로 다시 나와요"><span aria-hidden="true">↻</span> ${rp}</span>`));
      const mb = el(`<button type="button" class="pc-memo${r.start ? ' has' : ''}" aria-haspopup="dialog" aria-label="${esc(r.text)} 메모${r.start ? ' 있음' : ''}" title="${esc(r.start || '메모')}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/></svg></button>`);
      mb.onclick = e => { e.stopPropagation(); memoBubble(mb, r, readOnly(), 'start'); }; row.append(mb);
    }
    if ((r.section === '원장님리스트' && r.col === '릴스촬영') || (isDirector() && (r.section === '팔로업' || String(r.section).startsWith('카드:')))) row.append(linkBtn(r)); // 영상 링크(🔗+ 넣기, 🔗 누르면 팝업)
    if (isDone(r) && !opts.noStatus && (isTaskSec(r.section) || r.section === '원장님리스트' || ['공통업무', '공통반복'].includes(r.section))) { // 완료일: 연한 회색, 눌러서 날짜 수정
      const c = String(r.completed || r.date).slice(0, 10), dd = el(`<label class="done-date" title="완료일 수정">${c.slice(5).replace('-', '/')}<input type="date" value="${c}" max="${todayKst()}" aria-label="완료일 수정"></label>`);
      dd.querySelector('input').onchange = e => { const v = e.target.value; if (!v) return; if (!r._who && v < r.date) return moveDoneTo(r, v); updateRow(r, { completed: v }); toast(`완료일을 ${v.slice(5).replace('-', '/')}로 바꿨습니다`); render(); loadDone(); };
      row.append(dd);
    }
    if (NESTABLE.has(r.section)) { // 하위 업무 입력칸만 열고, 실제로 하나 입력해야 프로젝트가 된다 (Esc·빈칸으로 벗어나면 취소)
      const project = el('<button class="project-start" title="하위 업무를 추가해 프로젝트로 관리">+ 하위 업무</button>');
      project.onclick = () => {
        if (row.nextElementSibling?.classList.contains('sub-add')) return row.nextElementSibling.querySelector('input').focus();
        const box = addInput(text => { changeSubtask(r, { id: newId(r.date), date: r.date, section: '하위업무', col: r.id, status: 'todo', text, start: '', end: '' }, {}); }, '하위 업무 입력 후 Enter · Esc 취소');
        box.classList.add('sub-add'); const i = box.querySelector('input');
        i.addEventListener('blur', () => setTimeout(() => { if (!i.value.trim()) box.remove(); }, 150));
        i.addEventListener('keydown', e => { if (e.key === 'Escape') box.remove(); });
        row.after(box); i.focus();
      };
      row.append(project);
    }
    row.append(del); return row;
  }
  // 상태 버튼: 클릭/Space/Enter = 다음 상태, 1초 꾹 누르기 = 바로 완료, 우클릭·Shift+F10 = 상태 바로 선택 메뉴(휴대폰은 업무의 ⋯ 메뉴)
  const HOLD_MS = 1000; // styles.css 의 .st.holding 채워지는 시간과 같게
  function statusButton(r, set) {
    const c = statusCode(r.status), n = nextStatus(c), can = c !== 'done';
    const b = el(`<button type="button" class="st st-${c}" title="${STAT[c].label} · 클릭: ${STAT[n].label}${can ? ' / 1초 꾹: 바로 완료' : ''} / 우클릭: 상태 선택" aria-label="상태: ${STAT[c].label}. 눌러서 ${STAT[n].label}(으)로 변경${can ? ', 1초 꾹 누르면 바로 완료' : ''}" aria-haspopup="menu">${statusIcon(c)}</button>`);
    b.dataset.rid = r.id;
    let touch = false;
    const apply = k => { set(k); requestAnimationFrame(() => document.querySelector(`.st[data-rid="${CSS.escape(r.id)}"]`)?.focus({ preventScroll: true })); }; // 다시 그려도 키보드 포커스 유지(화면은 따라가지 않음)
    b.onclick = () => apply(n);
    b.oncontextmenu = e => { e.preventDefault(); if (!touch) statusMenu(b, c, apply); }; // 터치로 꾹 누를 때 브라우저가 보내는 우클릭은 무시
    b._finish = () => apply('done');
    b.onpointerdown = e => { touch = e.pointerType !== 'mouse'; if (can && e.button === 0) holdDone(e, b); };
    b.onkeydown = () => { touch = false; };
    return b;
  }
  function holdDone(e, b) {
    const x = e.clientX, y = e.clientY, ends = ['pointerup', 'pointercancel', 'blur'];
    const stop = ev => { if (ev?.type === 'blur' && ev.target !== window) return; /* 다른 칸에서 초점이 옮겨온 것은 취소가 아님 */ clearTimeout(timer); b.classList.remove('holding'); ends.forEach(t => removeEventListener(t, stop, true)); removeEventListener('pointermove', move, true); };
    const move = ev => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > 12) stop(); }; // 스크롤·밖으로 나가면 취소
    const timer = setTimeout(() => {
      stop();
      const eat = ev => { ev.preventDefault(); ev.stopPropagation(); }; // 손을 뗄 때 따라오는 클릭이 새로 그린 버튼을 누르지 않게
      addEventListener('click', eat, true);
      const up = () => { ['pointerup', 'pointercancel'].forEach(t => removeEventListener(t, up, true)); setTimeout(() => removeEventListener('click', eat, true), 60); };
      ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, up, true));
      const now = b.isConnected ? b : document.querySelector(`.st[data-rid="${CSS.escape(b.dataset.rid)}"]`); // 누르는 사이 다시 그려졌으면 새 버튼으로
      if (!now?.classList.contains('st-done')) now?._finish(); navigator.vibrate?.(15);
    }, HOLD_MS);
    b.classList.add('holding'); ends.forEach(t => addEventListener(t, stop, true)); addEventListener('pointermove', move, true);
  }
  function statusMenu(anchor, current, set, onDelete, extras = []) {
    document.querySelector('.st-menu')?.remove();
    const m = el(`<div class="st-menu" role="menu" aria-label="${onDelete ? '업무 메뉴' : '상태 선택'}">${Object.keys(STAT).map(k => `<button type="button" role="menuitemradio" aria-checked="${k === current}" data-k="${k}">${statusIcon(k)}<span>${STAT[k].label}</span></button>`).join('')}${extras.map((x, i) => `<button type="button" role="menuitem" class="st-extra" data-ex="${i}"><span>${esc(x.label)}</span></button>`).join('')}${onDelete ? `<button type="button" role="menuitem" class="st-del" data-del>${icon('x', 20)}<span>삭제</span></button>` : ''}</div>`);
    document.body.append(m);
    const a = anchor.getBoundingClientRect(), h = m.offsetHeight;
    m.style.left = Math.min(innerWidth - m.offsetWidth - 8, a.left) + 'px';
    m.style.top = (a.bottom + h + 8 > innerHeight ? a.top - h - 4 : a.bottom + 4) + 'px';
    const items = [...m.querySelectorAll('button')];
    const close = (refocus = true) => { m.remove(); removeEventListener('pointerdown', outside, true); if (refocus && anchor.isConnected) anchor.focus({ preventScroll: true }); };
    const outside = e => { if (!m.contains(e.target)) close(false); };
    addEventListener('pointerdown', outside, true);
    items.forEach((it, i) => {
      it.onclick = () => { close(false); if ('ex' in it.dataset) return extras[it.dataset.ex].run(); if ('del' in it.dataset) onDelete(); else if (it.dataset.k !== current) set(it.dataset.k); };
      it.onkeydown = e => {
        if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
      };
    });
    (items.find(x => x.dataset.k === current) || items[0]).focus();
  }
  const childrenOf = r => state.rows.filter(x => x.section === '하위업무' && x.col === r.id && x.date === r.date).sort((a, b) => (ord(a) - ord(b)) || 0);
  let applyMainW = () => {};
  const SUBTASKABLE = new Set(['배치예정', '변동업무', '팔로업']);
  const NESTABLE = new Set([...SUBTASKABLE, '주간고정']); // 하위 업무를 가질 수 있는 칸 (주간고정은 제자리에 남음)
  // 자동 배치: 하위 업무가 있으면 팔로업, 시작 전이면 배치예정, 진행·완료면 변동업무 (데일리·주간·릴스는 제자리)
  const placeFor = (r, code) => !SUBTASKABLE.has(r.section) || isDirector() ? r.section : // 원장님 워크시트엔 팔로업만 있어 제자리
    isProject(r) ? '팔로업' : code === 'todo' ? (r.section === '변동업무' && r._from !== '배치예정' ? '변동업무' : '배치예정') : '변동업무'; // 이미 변동업무에 배치한 건 시작 전으로 돌려도 제자리(배치예정에서 바로 완료했다 되돌린 건 배치예정으로)
  // 완료 축하: 작은 색종이가 잠깐 터지고 사라짐 (동작 줄이기 설정이면 생략)
  function confetti(at) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const b = at?.getBoundingClientRect?.() || { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 }, x = b.left + Math.min(b.width, 40) / 2, y = b.top + b.height / 2;
    const colors = ['#3182f6', '#0a8f55', '#f04452', '#ffb31a', '#7a5af8', '#00b8d9'];
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('i'); p.className = 'confetti'; p.style.cssText = `left:${x}px;top:${y}px;background:${colors[i % colors.length]}`;
      document.body.append(p);
      const ang = Math.random() * Math.PI * 2, dist = 30 + Math.random() * 45, dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist - 20;
      p.animate([{ transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 30}px)) scale(.6) rotate(${Math.random() * 540}deg)`, opacity: 0 }], { duration: 750 + Math.random() * 250, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => p.remove();
    }
  }
  const setStatus = (r, code) => { if (r.section === '원장님리스트' && r.col === '릴스촬영' && isDone(r) !== (code === 'done')) reelShotSync(r, code === 'done'); if (code === 'done' && !isDone(r)) r._from = r.section; if (code === 'done' && !isDone(r) && (isTaskSec(r.section) || String(r.section).startsWith('원장님'))) shareDone(r); updateRow(r, { status: code, section: placeFor(r, code), completed: code === 'done' ? (isDone(r) && r.completed || todayKst()) : '' }); if (isTaskSec(r.section) || r.section.startsWith('공통') || r.section.startsWith('원장님')) holdSort(r.id); render(); if (code === 'done') { const b = document.querySelector(`.st[data-rid="${CSS.escape(r.id)}"]`); b?.classList.add('just-done'); confetti(b); } };
  const isProject = r => state.rows.some(x => x.section === '하위업무' && x.col === r.id && x.date === r.date); // 하위 업무가 1개 이상일 때만 프로젝트
  function progressOf(r) {
    const children = childrenOf(r), done = children.filter(isDone).length;
    return { total: children.length, done, percent: children.length ? Math.round(done / children.length * 100) : 0 };
  }
  function progressBar(r) {
    const p = progressOf(r);
    return `<div class="project-progress"><div class="project-progress-label"><span>${p.total ? `${p.done}/${p.total} 완료` : '하위 업무를 추가하세요'}</span><b>${p.percent}%</b></div><div class="project-track" role="progressbar" aria-label="${esc(r.text)} 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}"><span style="width:${p.percent}%"></span></div></div>`;
  }
  // 하위 업무: 화면을 먼저 바꾸고(바로 반영) 저장은 뒤에서 순서대로 보낸다. 실패하면 알리고 다시 불러온다.
  function changeSubtask(parent, child, patch, deleting = false) {
    const who = state.person, isNew = !deleting && !state.rows.some(x => x.id === child.id), next = { ...child, ...patch };
    { const pPrev = { status: parent.status, section: parent.section }, cur = state.rows.find(x => x.id === child.id), cPrev = cur && Object.fromEntries(Object.keys(patch).map(k => [k, cur[k]])), gone = deleting && cur;
      record(isNew ? '하위 업무 추가' : deleting ? '하위 업무 삭제' : '하위 업무 수정', () => {
        if (isNew) { state.rows = state.rows.filter(x => x.id !== child.id); removeIds([child.date + '|' + child.id], who); }
        else if (gone) { state.rows.push(gone); save([gone], who); }
        else if (cur) { Object.assign(cur, cPrev); save([cur], who); }
        Object.assign(parent, pPrev); save([parent], who); }); }
    if (deleting) state.rows = state.rows.filter(x => x.id !== child.id);
    else if (isNew) state.rows.push(next); else Object.assign(state.rows.find(x => x.id === child.id), patch);
    const children = childrenOf(parent), before = parent.status;
    parent.status = children.length && children.every(isDone) ? 'done' : children.some(isDone) ? 'doing' : 'todo';
    parent.section = SUBTASKABLE.has(parent.section) && children.length ? '팔로업' : parent.section;
    if (patch.status === 'done') confetti(document.activeElement);
    if (isNew) state.expanded.add('p:' + parent.id); // 하위 업무를 넣는 동안 펼친 채 유지
    if (parent.status === 'done' && before !== 'done') confetti(document.querySelector(`[data-id="${CSS.escape(parent.id)}"]`));
    render();
    if (isNew) document.querySelector(`.project-card[data-id="${CSS.escape(parent.id)}"] .add input`)?.focus(); // 연속 입력
    const rows = [{ ...parent }, ...(!deleting ? [next] : [])];
    changeSubtask.q = (changeSubtask.q || Promise.resolve()).then(async () => {
      if (deleting) await api.post({ action: 'delete', ids: [child.date + '|' + child.id], who });
      await api.post({ action: 'upsert', rows, who });
    }).catch(e => { toast('하위 업무 저장 실패: ' + e.message); load(); });
  }

  // 프로젝트(하위 업무가 있는 업무): 한 줄로 작게. 제목 · 작은 진행 막대 · n/m. 누르면 하위 업무가 펼쳐진다.
  function projectCard(r) {
    const p = progressOf(r), open = state.expanded.has('p:' + r.id);
    const card = el(`<div class="project-card${open ? ' open' : ''}" data-id="${esc(r.id)}"></div>`);
    const line = el('<div class="pc-line"></div>'); line.append(dragHandle(r));
    const title = el('<div class="project-title" role="textbox" aria-label="프로젝트 제목" contenteditable="plaintext-only"></div>'), chip = el('<span class="cat" hidden></span>');
    paintCat(r, chip, title);
    title.onfocus = () => { chip.hidden = true; title.textContent = r.text; }; // 고칠 때는 '분류) 내용' 원문 그대로
    title.onblur = () => { const text = title.textContent.trim(); if (text && text !== r.text) { updateRow(r, { text }); render(); } else paintCat(r, chip, title); };
    title.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); title.blur(); } if (e.key === 'Escape') { title.textContent = r.text; title.blur(); } };
    const C2 = 2 * Math.PI * 9, prog = el(`<span class="pc-ring" role="progressbar" aria-label="${esc(r.text)} 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.percent}"><svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="9" fill="none" stroke="var(--grey100)" stroke-width="3.5"/><circle cx="12" cy="12" r="9" fill="none" stroke="${p.percent === 100 ? 'var(--st-done)' : 'var(--blue)'}" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${(C2 * p.percent / 100).toFixed(1)} ${C2.toFixed(1)}" transform="rotate(-90 12 12)"/></svg></span>`);
    const tog = el(`<button type="button" class="pc-toggle" aria-expanded="${open}" title="하위 업무 ${open ? '접기' : '펼치기'}">${p.done}/${p.total} · ${p.percent}% <span aria-hidden="true">${open ? '▴' : '▾'}</span></button>`);
    tog.onclick = () => { open ? state.expanded.delete('p:' + r.id) : state.expanded.add('p:' + r.id); render(); };
    const del = el(`<button class="del" title="프로젝트 삭제" aria-label="프로젝트 삭제">${icon('x', 14)}</button>`); del.onclick = () => { deleteRow(r); render(); };
    const memo = el(`<button type="button" class="pc-memo${r.end ? ' has' : ''}" aria-haspopup="dialog" aria-label="${esc(r.text)} 메모${r.end ? ' 있음' : ''}" title="${esc(r.end || '메모')}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/></svg></button>`);
    memo.onclick = e => { e.stopPropagation(); memoBubble(memo, r, readOnly()); };
    line.append(chip, title, memo, prog, tog, del); card.append(line);
    if (!open && !state.printAll) return card; // 인쇄할 때는 하위 업무까지 모두 펼쳐서
    const list = el('<div class="subtasks"></div>');
    childrenOf(r).forEach(child => {
      const sub = el('<div class="subtask"></div>'); sub.dataset.id = child.id;
      const check = el('<input type="checkbox">'); check.checked = isDone(child); check.setAttribute('aria-label', child.text + ' 완료');
      check.onchange = () => { if (check.checked && !isDone(child)) shareDone(child); changeSubtask(r, child, { status: check.checked ? 'done' : 'todo', completed: check.checked ? todayKst() : '' }); };
      const text = el(`<div class="subtask-text${check.checked ? ' done' : ''}" role="textbox" aria-label="하위 업무 내용" contenteditable="plaintext-only"></div>`); text.textContent = child.text;
      text.onblur = () => { const value = text.textContent.trim(); if (value && value !== child.text) changeSubtask(r, child, { text: value }); else if (!value) text.textContent = child.text; };
      text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); text.blur(); } };
      const remove = el(`<button title="하위 업무 삭제" aria-label="하위 업무 삭제">${icon('x', 14)}</button>`); remove.onclick = () => changeSubtask(r, child, {}, true);
      const grip = el(`<button type="button" class="drag sub-grip" aria-label="${esc(child.text)} 순서 바꾸기·타임라인으로 끌기" title="위아래로 끌어 순서 바꾸기 · 타임라인으로 끌어 넣기">${icon('drag', 14)}</button>`);
      grip.onpointerdown = e => startDrag(e, sub, child, { tlOnly: true });
      sub.append(grip, check, text);
      if (isDone(child)) { // 완료일: 오른쪽에 연한 날짜, 눌러서 고침(완료 업무 목록이 이 날짜로 모임)
        const c = String(child.completed || child.date).slice(0, 10), dd = el(`<label class="done-date" title="완료일 수정">${c.slice(5).replace('-', '/')}<input type="date" value="${c}" max="${todayKst()}" aria-label="${esc(child.text)} 완료일 수정"></label>`);
        dd.querySelector('input').onchange = e => { if (!e.target.value) return; changeSubtask(r, child, { completed: e.target.value }); toast(`완료일을 ${e.target.value.slice(5).replace('-', '/')}로 바꿨습니다`); loadDone(); };
        sub.append(dd);
      }
      sub.append(remove); list.append(sub);
    });
    card.append(list, addInput(text => changeSubtask(r, { id: newId(r.date), date: r.date, section: '하위업무', col: r.id, status: 'todo', text, start: '', end: '' }, {}), '+ 하위 업무 추가 (Enter)'));
    return card;
  }


  function addInput(onAdd, ph = '+ 추가 (Enter)') {
    const w = el(`<div class="add"><input aria-label="${esc(ph)}" placeholder="${esc(ph)}"></div>`); const i = w.firstChild;
    i.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === 'Escape') { i.value = ''; i.blur(); }
      if (e.key !== 'Enter' || !i.value.trim()) return;
      const idx = [...document.querySelectorAll('.add input')].indexOf(i);
      onAdd(i.value.trim()); i.value = '';
      if (!i.isConnected && document.activeElement?.matches('.add input')) return; // 추가한 쪽이 이미 다음 입력칸에 포커스를 줬음
      render();
      document.querySelectorAll('.add input')[idx]?.focus(); // 연속 입력: 같은 자리의 입력칸으로 포커스 복귀
    };
    return w;
  }
  function itemList(date, section, col, opts = {}) {
    const box = document.createElement('div'); if (opts.doneLast) { box.className = 'task-list'; box.dataset.section = section; if (col !== undefined) box.dataset.col = col; }
    let rows = rowsFor(date, section, col);
    if (opts.doneLast && state.doneLast) rows = rankSort(rows);
    const key = date + section + (col ?? '');
    const hide = state.collapse && isTaskSec(section) && !state.expanded.has(key);
    let hidden = 0;
    rows.forEach(r => { const n = itemRow(r, opts); if (hide && isDone(r)) { n.classList.add('collapsed'); hidden++; } box.append(n); });
    if (hidden) { const m = el(`<button class="more">… 완료 ${hidden}건 보기</button>`); m.onclick = () => { state.expanded.add(key); render(); }; box.append(m); }
    else if (state.collapse && isTaskSec(section) && state.expanded.has(key) && rows.some(isDone)) { const m = el('<button class="more">▲ 완료 접기</button>'); m.onclick = () => { state.expanded.delete(key); render(); }; box.append(m); }
    box.append(addInput(text => opts.onAdd ? opts.onAdd(text) : addRow({ date, section, col: col ?? '', text, status: opts.noStatus ? '' : (opts.defaultStatus || 'todo') })));
    return box;
  }
  // 완료 정렬: 방금 바꾼 행은 400ms 제자리에 두었다가 220ms 동안 새 위치로 이동(FLIP)
  const sortHold = new Set();
  // 진행 중 → 시작 전·확인 필요 → 완료 순 (방금 바꾼 행은 잠시 제자리)
  const rankOf = r => sortHold.has(r.id) ? 1 : isDone(r) ? 2 : statusCode(r.status) === 'doing' ? 0 : 1;
  const rankSort = rows => rows.map((r, i) => [r, i]).sort((a, b) => rankOf(a[0]) - rankOf(b[0]) || a[1] - b[1]).map(x => x[0]);
  function holdSort(id) {
    if (!state.doneLast) return;
    sortHold.add(id); clearTimeout(holdSort.t);
    holdSort.t = setTimeout(() => {
      const rows = () => document.querySelectorAll('#report .row[data-id], #sharedtasks .row[data-id]');
      const before = new Map([...rows()].map(n => [n.dataset.id, n.getBoundingClientRect().top]));
      const focused = document.activeElement?.dataset?.rid;
      sortHold.clear(); renderReport(); renderShared();
      if (focused) document.querySelector(`.st[data-rid="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      rows().forEach(n => { const dy = (before.get(n.dataset.id) ?? NaN) - n.getBoundingClientRect().top; if (dy) n.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,0,0,1)' } /* = --dur, --ease */); });
    }, 400);
  }
  /* ---------- 드래그로 순서·칸 이동: 손잡이를 끌어 놓으면 그 칸의 순서를 1..n 으로 다시 저장 ---------- */
  // 공통 업무 → 공용 캘린더 날짜에 놓으면 시간 입력 창이 뜬다(가까운 30분 + 1시간 기본)
  function startCalDrag(e, node, r) {
    if (e.button !== 0) return; e.preventDefault();
    const box = node.getBoundingClientRect(), ghost = node.cloneNode(true), dx = e.clientX - box.left, dy = e.clientY - box.top; let day = null;
    ghost.classList.add('drag-ghost', 'lifted'); Object.assign(ghost.style, { width: box.width + 'px', left: box.left + 'px', top: box.top + 'px' }); document.body.append(ghost); node.classList.add('dragging'); dragOn(true);
    const move = ev => {
      ghost.style.left = ev.clientX - dx + 'px'; ghost.style.top = ev.clientY - dy + 'px';
      ghost.hidden = true; const d = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#sharedcal .sc-day[data-date]'); ghost.hidden = false;
      if (d !== day) { day?.classList.remove('drop-hover'); day = d; day?.classList.add('drop-hover'); }
      if (ev.clientY < 80) scrollBy(0, -12); else if (ev.clientY > innerHeight - 80) scrollBy(0, 12);
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); ghost.remove(); node.classList.remove('dragging'); dragOn(false);
      if (!day) return; day.classList.remove('drop-hover');
      openEditor({ date: day.dataset.date, section: '일정', col: state.person, ...nearSlot(), text: r.text.replace(CAT_RE, '').trim() || r.text, _who: SHARED }, day, true);
      setTimeout(() => $('beStart').focus(), 0); toast('시간을 정하고 저장하세요 (예: 1400)');
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  function dupMenu(anchor, r) {
    document.querySelector('.dup-pop')?.remove();
    const pop = el(`<div class="dup-pop" role="menu"><button type="button" role="menuitem">복제</button></div>`);
    document.body.append(pop); placePop(pop, anchor, { gap: 4 }); pop.querySelector('button').focus();
    pop.querySelector('button').onclick = () => { pop.remove(); duplicateRow(r); };
    setTimeout(() => addEventListener('pointerdown', function off(e) { if (!pop.contains(e.target)) { pop.remove(); removeEventListener('pointerdown', off); } }), 0);
    pop.onkeydown = e => { if (e.key === 'Escape') { pop.remove(); anchor.focus(); } };
  }
  // 복제: '제목(1)', '제목(2)'… 하위 업무도 그대로
  function duplicateRow(r) {
    const base = r.text.replace(/\s*\(\d+\)\s*$/, '').trim(), esc2 = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp('^' + esc2 + '\\((\\d+)\\)$');
    const n = 1 + Math.max(0, ...state.rows.filter(x => x.date === r.date && x.section === r.section).map(x => +(x.text.trim().match(re)?.[1] || 0)));
    const copy = addRow({ date: r.date, section: r.section, col: r.col, status: r.status, text: `${base}(${n})`, start: r.start, end: r.end });
    if (copy) childrenOf(r).forEach(c => addRow({ date: c.date, section: '하위업무', col: copy.id, status: c.status, text: c.text }));
    toast(`"${base}(${n})"로 복제했습니다`); render();
  }
  function dragHandle(r) {
    const h = el(`<button type="button" class="drag" aria-label="끌어서 옮기기" title="끌어서 순서·칸 이동">${icon('drag', 16)}</button>`);
    h.onpointerdown = e => startDrag(e, h.closest('.row,.project-card'), r);
    h.onkeydown = e => { // 키보드: ↑↓ 로 같은 칸 안에서 한 칸씩 이동
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const list = rowsFor(r.date, r.section, r.section.startsWith('원장님') ? r.col : undefined), i = list.indexOf(r), j = i + (e.key === 'ArrowUp' ? -1 : 1);
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]]; list.forEach((x, k) => { x.order = String(k + 1); }); save(list); render();
      document.querySelector(`[data-id="${CSS.escape(r.id)}"] .drag`)?.focus();
    };
    h.setAttribute('aria-label', '끌어서 옮기기, 화살표 위·아래로 순서 이동');
    return h;
  }
  // 끄는 중 표시: 손 모양 커서 고정, 놓을 칸(목록) 강조
  const dragOn = on => document.documentElement.classList.toggle('is-dragging', on);
  let dropZone = null; const zoneOf = n => n?.closest('.task-list, .subtasks, .card-col') || null;
  const markZone = z => { if (z === dropZone) return; dropZone?.classList.remove('drop-zone'); dropZone = z; dropZone?.classList.add('drop-zone'); };
  // 릴스 링크는 새 창 대신 화면 위 팝업으로(배경·닫기·Esc 로 닫힘). Ctrl/⌘/가운데 클릭은 원래대로 새 탭
  const reelEmbed = u => { const m = String(u).match(/instagram\.com\/(?:[\w.]+\/)?(reels?|p|tv)\/([\w-]+)/i); if (m) return `https://www.instagram.com/${m[1] === 'tv' ? 'tv' : m[1].startsWith('reel') ? 'reel' : 'p'}/${m[2]}/embed/`;
    const y = String(u).match(/(?:youtube\.com\/(?:shorts\/|watch\?v=)|youtu\.be\/)([\w-]{6,})/i); return y ? `https://www.youtube.com/embed/${y[1]}` : ''; };
  function buildReel(u, src, hold) {
    const m = el(`<div class="reel-pop" role="dialog" aria-modal="true" aria-label="영상 보기"><div class="reel-box"><div class="reel-bar"><a href="${esc(u)}" target="_blank" rel="noopener">원본에서 열기 <span aria-hidden="true">↗</span></a><button type="button" class="reel-x" aria-label="닫기">${icon('x', 18)}</button></div></div></div>`);
    m.firstElementChild.append(/instagram\.com/.test(src) && window.UiKit?.igView ? window.UiKit.igView(u, src, hold) // 우리 계정 글은 직접 재생(ui-kit.js)
      : el(`<iframe src="${esc(src)}" allow="autoplay; encrypted-media; picture-in-picture; clipboard-write" allowfullscreen title="영상"></iframe>`));
    return m;
  }
  // 링크에 마우스를 올리면 팝업을 숨긴 채 미리 만들어 두고(한 번에 하나, 20초 안에 안 누르면 버림), 누르면 보이기만 한다
  let warm = null;
  const dropWarm = () => { if (warm) { clearTimeout(warm.t); warm.m.remove(); warm = null; } };
  function warmReel(u) {
    if (warm?.u === u || document.querySelector('.reel-pop')) return;
    const src = reelEmbed(u); if (!src) return;
    dropWarm(); const m = buildReel(u, src, true); m.className = 'reel-warm'; m.inert = true; document.body.append(m);
    warm = { u, m, t: setTimeout(dropWarm, 20000) };
  }
  function openReel(u) {
    const src = reelEmbed(u); if (!src) return false;
    document.querySelector('.reel-pop')?.remove();
    let m;
    if (warm?.u === u) { m = warm.m; clearTimeout(warm.t); warm = null; m.className = 'reel-pop'; m.inert = false; m.querySelector('.ig-view')?.go?.(); }
    else { dropWarm(); m = buildReel(u, src); document.body.append(m); }
    const close = () => { m.remove(); removeEventListener('keydown', esc_, true); }, esc_ = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    m.onclick = e => { if (e.target === m || e.target.closest('.reel-x')) close(); };
    addEventListener('keydown', esc_, true); m.querySelector('.reel-x').focus();
    return true;
  }
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href]'); if (!a || a.closest('.reel-pop')) return;
    if (openReel(a.href)) e.preventDefault();
  });
  let hoverT; // 스치기만 한 링크는 건너뜀(80ms). 터치는 누르는 순간 준비
  document.addEventListener('pointerover', e => { clearTimeout(hoverT); const a = e.target.closest?.('a[href]'); if (a && e.pointerType === 'mouse' && !a.closest('.reel-pop')) hoverT = setTimeout(() => warmReel(a.href), 80); });
  document.addEventListener('pointerdown', e => { const a = e.button === 0 && e.target.closest?.('a[href]'); if (a && !a.closest('.reel-pop')) warmReel(a.href); });
  function startDrag(e, node, r, opts = {}) {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, pointer = e.pointerId, handle = e.target.closest('.drag'); let moved = false;
    const box = node.getBoundingClientRect(), ghost = node.cloneNode(true), ph = el('<div class="drop-ph"></div>');
    ghost.classList.add('drag-ghost'); Object.assign(ghost.style, { width: box.width + 'px', left: box.left + 'px', top: box.top + 'px' });
    ph.style.height = box.height + 'px'; node.after(ph); node.classList.add('dragging'); document.body.append(ghost);
    const dy = e.clientY - box.top, dx = e.clientX - box.left;
    let nestTo = null, hold = null, calDay = null; const tlGhost = el('<div class="tl-block ghost tl-drop"><small></small></div>');
    const move = ev => {
      if (ev.pointerId !== pointer) return;
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return; if (!moved) { node.classList.add('drag-moved'); ghost.classList.add('lifted'); dragOn(true); } moved = true;
      ghost.style.top = ev.clientY - dy + 'px'; ghost.style.left = ev.clientX - dx + 'px';
      ghost.hidden = true; const under = document.elementFromPoint(ev.clientX, ev.clientY); ghost.hidden = false;
      // 원장님 워크시트: 원장님 캘린더 날짜 위에 놓으면 그날 완료로 배치
      const cd = isDirector() && !opts.tlOnly ? under?.closest('#sharedcal .sc-day[data-date]') : null;
      if (cd !== calDay) { calDay?.classList.remove('drop-hover'); calDay = cd; calDay?.classList.add('drop-hover'); }
      if (cd) { clearNest(); tlGhost.remove(); ph.hidden = true; markZone(null); return; } ph.hidden = false;
      // 타임라인 위: 1시간 블록 미리보기 (원래 업무는 제자리에 남음)
      const tl = under?.closest('.tl-grid');
      if (tl) {
        const rc = tl.getBoundingClientRect(), s = Math.min(yToMin(ev.clientY - rc.top, tl), H1 * 60 - 60);
        clearNest(); ph.hidden = true; if (!tlGhost.isConnected) tl.append(tlGhost); place(tlGhost, toTime(s), toTime(s + 60));
        tlGhost.firstChild.textContent = `${toTime(s)} ~ ${toTime(s + 60)} · ${r.text}`; markZone(null); return;
      }
      tlGhost.remove();
      if (opts.tlOnly) { // 하위 업무: 같은 목록 안에서는 순서 이동
        const st = under?.closest('.subtask[data-id]'); if (st && st !== node && st.parentElement === node.parentElement) { const t = st.getBoundingClientRect(); st[ev.clientY < t.top + t.height / 2 ? 'before' : 'after'](ph); }
        markZone(zoneOf(ph)); if (ev.clientY < 80) scrollBy(0, -12); else if (ev.clientY > innerHeight - 80) scrollBy(0, 12); return; }
      const target = under?.closest('.task-list .row[data-id], .task-list .project-card[data-id]');
      const list = under?.closest('.task-list');
      // 다른 업무 가운데에 0.7초 머무르면 그 업무의 하위 업무로 넣을 준비 (테두리 표시). 가장자리로 가면 순서 이동.
      const t = target && target !== node && target.getBoundingClientRect(), mid = t && ev.clientY > t.top + t.height * .25 && ev.clientY < t.bottom - t.height * .25;
      const parent = mid && canNest && state.rows.find(x => x.id === target.dataset.id);
      if (parent && NESTABLE.has(parent.section)) {
        if (hold?.el !== target) { clearNest(); hold = { el: target, timer: setTimeout(() => { nestTo = parent; target.classList.add('nest-target'); ph.hidden = true; }, 700) }; }
        return;
      }
      clearNest();
      if (target && target !== node) { target[ev.clientY < t.top + t.height / 2 ? 'before' : 'after'](ph); }
      else if (list && !target) list.querySelector('.add')?.before(ph);
      markZone(ph.isConnected && !ph.hidden ? zoneOf(ph) : null);
      if (ev.clientY < 80) scrollBy(0, -12); else if (ev.clientY > innerHeight - 80) scrollBy(0, 12);
    };
    const canNest = r.section !== '하위업무' && !isProject(r) && TASK_KEYS.has(r.section) && !String(r.col).startsWith('plan:');
    const clearNest = () => { if (hold) { clearTimeout(hold.timer); hold.el.classList.remove('nest-target'); } hold = null; nestTo = null; ph.hidden = false; };
    const finish = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      removeEventListener('pointercancel', cancel); removeEventListener('blur', cancel); removeEventListener('keydown', escape);
      ghost.remove(); tlGhost.remove(); node.classList.remove('dragging', 'drag-moved'); dragOn(false); markZone(null);
      calDay?.classList.remove('drop-hover'); clearNest();
    };
    const cancel = ev => { if (ev.type === 'pointercancel' && ev.pointerId !== pointer) return; finish(); ph.remove(); };
    const escape = ev => { if (ev.key === 'Escape') cancel(ev); };
    const up = ev => {
      if (ev.pointerId !== pointer) return;
      // Use the hit at release, not a nested target or timeline preview left by a previous move.
      ghost.hidden = true;
      const under = moved ? document.elementFromPoint(ev.clientX, ev.clientY) : null;
      const tl = under?.closest('.tl-grid');
      const day = isDirector() && !opts.tlOnly ? under?.closest('#sharedcal .sc-day[data-date]') : null;
      const target = under?.closest('.task-list .row[data-id], .task-list .project-card[data-id]');
      const box = target?.getBoundingClientRect();
      const middle = box && ev.clientY > box.top + box.height * .25 && ev.clientY < box.bottom - box.height * .25;
      const parent = !tl && !day && middle && hold?.el === target ? nestTo : null;
      const inList = under?.closest('.task-list[data-section]');
      const inKids = under?.closest('.subtasks') === node.closest('.subtasks');
      const tlAt = tl ? Math.min(yToMin(ev.clientY - tl.getBoundingClientRect().top, tl), H1 * 60 - 60) : null;
      finish();
      if (tlAt != null) {
        ph.remove();
        const text = r.text.replace(CAT_RE, '') || r.text, start = toTime(tlAt), end = toTime(tlAt + 60);
        const origin = isTaskSec(r.section) ? 'tl-' + r.id : '';
        const siblings = origin ? rowsFor(state.sel, '타임라인').filter(x => x.origin === origin) : [];
        const exact = siblings.find(x => x.start === start && x.end === end);
        // A move updates the same row so a failed save cannot delete the existing block.
        const existing = exact || (r.section === '변동업무' ? siblings[0] : null);
        if (existing) {
          if (existing.start === start && existing.end === end && existing.text === text) return toast('이미 이 시간에 있어요');
          updateRow(existing, { start, end, text });
        } else addRow({ date: state.sel, section: '타임라인', start, end, text, ...(origin && { origin }) });
        toast(`${start}~${end} ${existing ? '타임라인에서 옮겼습니다' : '타임라인에 넣었습니다'}`); return render();
      }
      if (day) {
        const d = day.dataset.date; ph.remove();
        updateRow(r, { status: 'done', completed: d });
        addRow({ date: d, section: '원장님일정', text: '✅ ' + r.text.replace(/\s*\n\s*/g, ' / ').trim(), status: 'done', _who: DIRECTOR_WHO });
        toast(`${d.slice(5).replace('-', '/')} 완료로 캘린더에 넣었습니다`); confetti(handle); renderShared(); return render();
      }
      if (parent) {
        ph.remove(); changeSubtask(parent, r, { section: '하위업무', col: parent.id, date: parent.date, order: '' });
        state.expanded.add('p:' + parent.id); toast(`"${parent.text.replace(CAT_RE, '') || parent.text}" 하위 업무로 넣었습니다`); return render();
      }
      if (opts.tlOnly && moved && inKids && ph.parentElement === node.parentElement) {
        ph.replaceWith(node); const ch = [];
        const prevs = []; [...node.parentElement.querySelectorAll(':scope > .subtask[data-id]')].forEach((n, i) => { const x = state.rows.find(y => y.id === n.dataset.id); if (x && x.order !== String(i + 1)) { prevs.push([x, x.order]); x.order = String(i + 1); ch.push(x); } });
        if (prevs.length) record('하위 업무 순서', () => { prevs.forEach(([x, o]) => { x.order = o; }); save(prevs.map(([x]) => x)); });
        if (ch.length) save(ch); return render();
      }
      if (!moved || opts.tlOnly) { ph.remove(); if (!moved && r.section === '팔로업' && handle) dupMenu(handle, r); return; } // 짧게 누르거나 꾹 눌렀다 떼면: 복제 메뉴
      const list = ph.closest('.task-list[data-section]'); if (!list || list !== inList) { ph.remove(); return; }
      ph.replaceWith(node);
      const key = list.dataset.section, col = list.dataset.col, ids = [...list.querySelectorAll(':scope > [data-id]')].map(n => n.dataset.id);
      const changed = [];
      const prevs = [];
      const isCard = sec => String(sec).startsWith('카드:');
      ids.forEach((id, i) => { const x = state.rows.find(y => y.id === id); if (!x) return; const patch = { order: String(i + 1), section: key, ...(col !== undefined && { col }) };
        // 직접 만든 카드 ↔ 다른 칸: 카드는 시작 칸=메모, col=반복(rep:)으로 쓴다. 칸을 건너면 비워서 릴스 단계·숙제 링크가 메모로 보이거나 반복이 숨어 남지 않게
        if (x.section !== key && (isCard(x.section) || isCard(key))) { if (x.start) patch.start = ''; if (/^rep:/.test(x.col || '') && !isCard(key)) patch.col = ''; }
        if (Object.keys(patch).some(k => x[k] !== patch[k])) { prevs.push([x, { order: x.order, section: x.section, col: x.col, start: x.start }]); Object.assign(x, patch); changed.push(x); } });
      if (prevs.length) record('순서 이동', () => { prevs.forEach(([x, p]) => Object.assign(x, p)); save(prevs.map(([x]) => x)); });
      if (changed.length) save(changed);
      render();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    addEventListener('pointercancel', cancel); addEventListener('blur', cancel); addEventListener('keydown', escape);
  }
  /* ---------- 릴스: 제목(링크) + 촬영/편집/업로드 단계 버튼. 셋 다 누르면 완료, 촬영을 누르면 영상 기획 시트에 ⭕ ---------- */
  const REEL_STEPS = ['촬영', '편집', '업로드'];
  // 보고서 카드 배치(사람별 브라우저 저장): 왼쪽·오른쪽 두 칸, 순서, 카드별 테두리·채우기 색
  /* ---------- 릴스 보드(reels-board.js): 카드를 다른 칸으로 끌면 단계 이동 → 영상 기획 시트 + 오늘 릴스 업무 행 + 완료 업무 ---------- */
  const planOf = r => [r.col, r.start, r.end].map(String).find(x => /^plan:\d+$/.test(x)); // 영상 기획과 연결된 행
  const hwByPlan = rows => Object.fromEntries((rows || []).filter(r => (r.section === '원장님숙제' || (r.section === '원장님리스트' && r.col === '릴스촬영')) && planOf(r)).map(r => [planOf(r), r])); // 원장님 숙제·내부 촬영 리스트
  // 보드는 두 화면에서 같이 쓰므로, 지금 열린 시트면 화면 값을, 아니면 그 사람의 오늘 시트를 읽어서 고친다
  async function sheetOf(who) {
    const d = todayKst(), local = state.person === who && state.dates.includes(d), rows = local ? state.rows.filter(r => r.date === d) : (await api.get({ who, from: d, to: d })).rows || [];
    return { rows, put: (r, v) => local ? (r ? updateRow(r, v) : addRow(v)) : api.post({ action: 'upsert', who, rows: [r ? { ...r, ...v } : { id: newId(d), status: '', col: '', text: '', start: '', end: '', ...v }] }),
      drop: list => local && deleteRows(list) };
  }
  async function reelStep(p, st, on) {
    const d = todayKst(), owner = C.REELS_OWNER || state.person, j = await api.post({ action: 'reelsStep', row: p.row, step: st, on });
    if (st === '촬영') p.shot = on; if (st === '편집') p.edit = on; if (st === '업로드') p.up = on; p.at = d;
    const steps = new Set([p.shot && '촬영', p.edit && '편집', p.up && '업로드'].filter(Boolean));
    const start = REEL_STEPS.filter(x => steps.has(x)).join(','), status = steps.size === REEL_STEPS.length ? 'done' : steps.size ? 'doing' : 'todo', completed = status === 'done' ? d : '';
    const sheet = await sheetOf(owner), r = sheet.rows.find(x => x.section === '릴스업무' && x.col === 'plan:' + p.row);
    if (r) await sheet.put(r, { start, status, completed, ...(j.link && { end: j.link }) });
    else if (steps.size) await sheet.put(null, { date: d, section: '릴스업무', col: 'plan:' + p.row, text: p.title, start, status, end: j.link || (/^https?:/.test(p.ref || '') ? p.ref : ''), completed });
    if (st !== '업로드' && (state.person === owner || state.dir.me === owner)) { // 완료 업무 기록은 릴스 담당자 본인이 옮겼을 때만(남의 변동업무는 서버가 막음). 업로드는 릴스 행 자체가 완료
      const text = `릴스 ${st} 완료: ${p.title}`, mine = sheet.rows.filter(x => x.section === '변동업무' && x.text === text);
      if (on && !mine.length) await sheet.put(null, { date: d, section: '변동업무', text, status: 'done', completed: d }); if (!on && mine.length) sheet.drop(mine);
    }
    if (st === '촬영') { // 원장님 숙제·내부 촬영 리스트도 같이 체크
      const dir = isDirector() ? await sheetOf(DIRECTOR_WHO) : null, hw = (dir ? hwByPlan(dir.rows) : state.dirHw || {})['plan:' + p.row], v = { status: on ? 'done' : 'todo', completed: on ? d : '' };
      if (hw && isDone(hw) !== on) { if (dir) await dir.put(hw, v); else { Object.assign(hw, v); api.post({ action: 'upsert', who: DIRECTOR_WHO, rows: [hw] }).catch(e => toast('원장님 숙제 반영 실패: ' + e.message)); } }
    }
    return j;
  }
  async function reelMove(p, to, kind) { // to: ReelsBoard.COLS 번호, kind: 숙제·내부촬영 칸의 국내/영어(국외)
    const from = window.ReelsBoard.stage(p), name = window.ReelsBoard.COLS[to] + (kind ? (kind === '영어' ? ' 국외' : ' 국내') : ''); let link = '';
    const type = to === 0 ? '미배치' : to === 1 ? '숙제' : /^(내부|릴스)촬영$/.test(p.type) || (to > 2 && p.type === '숙제') ? p.type : '내부촬영';
    try {
      if (from > 2) for (const [st, k] of [['업로드', 'up'], ['편집', 'edit'], ['촬영', 'shot']]) if (p[k] && to < (st === '촬영' ? 3 : 4)) await reelStep(p, st, false);
      if (type !== p.type || (kind && kind !== p.kind)) { await api.post({ action: 'reelsType', row: p.row, type, ...(kind && { kind }) }); if (type !== p.type) p.at = todayKst(); p.type = type; if (kind) p.kind = kind; }
      if (to > 2) for (const [st, k] of [['촬영', 'shot'], ['편집', 'edit'], ['업로드', 'up']]) if (!p[k] && (st === '촬영' || to === 4)) { const j = await reelStep(p, st, true); link = j.link || link; }
      toast(to === 4 && !link ? '업로드로 기록했어요. 콘텐츠 캘린더에 게시물이 올라오면 링크가 채워집니다' : `"${p.title}" ${name}(으)로 ${to >= from ? '옮겼어요' : '되돌렸어요'}`);
    } catch (e) { toast('영상 기획 반영 실패: ' + e.message); throw e; }
    finally { cacheSet('reelsPlan', state.reelPlan); render(); }
  }
  async function reelRename(p, title) {
    try { await api.post({ action: 'planRename', row: p.row, title, owner: C.REELS_OWNER || '' }); state.rows.filter(x => planOf(x) === 'plan:' + p.row).forEach(x => { x.text = title; }); cacheSet('reelsPlan', state.reelPlan); if (window.ContentHub?.invalidate) window.ContentHub.invalidate(); toast('제목을 바꿨어요 (영상 기획·연결된 보고서 함께)'); render(); }
    catch (e) { toast('제목 바꾸기 실패: ' + e.message); throw e; }
  }
  async function reelAdd(text) { // 영상 기획 시트에 새 기획 행으로
    const title = text.replace(CAT_RE, '').trim() || text;
    try { const j = await api.post({ action: 'reelsAdd', title }); if (!j.row) throw new Error('기획 행을 찾지 못했습니다');
      state.reelPlan.push({ row: j.row, title, kind: '국내', type: '내부촬영', shot: false, edit: false, at: todayKst(), ref: '' }); cacheSet('reelsPlan', state.reelPlan); toast('영상 기획 시트에도 추가했습니다'); }
    catch (e) { toast('추가하지 못했어요: ' + e.message); throw e; }
  }
  async function reelDrop(p, reject) { // 기각: 영상 기획에 기각 표시 / 삭제: 영상 기획에서도 지움(휴지통에서 되살릴 수 있음)
    if (!await ask(`"${p.title}"`, { title: reject ? '릴스를 기각할까요?' : '영상 기획에서 삭제할까요?', ok: reject ? '기각' : '삭제', danger: true })) return;
    const i = state.reelPlan.indexOf(p); if (i < 0) return; state.reelPlan.splice(i, 1); render();
    try { await api.post({ action: reject ? 'reelsReject' : 'reelsDelete', row: p.row }); cacheSet('reelsPlan', state.reelPlan); toast(reject ? '기각했습니다' : '삭제했습니다 (휴지통에서 되살릴 수 있어요)');
      if (state.person === C.REELS_OWNER) { const mine = state.rows.filter(r => r.date === todayKst() && r.section === '릴스업무' && r.col === 'plan:' + p.row && !isDone(r)); if (mine.length) deleteRows(mine); } }
    catch (e) { state.reelPlan.splice(i, 0, p); render(); toast((reject ? '기각' : '삭제') + '하지 못했어요: ' + e.message); }
  }
  let board = null;
  function paintBoard() { // 일간보고서(릴스 담당)와 원장님 워크시트가 같은 보드 하나를 쓴다
    const host = $('reelsBoard'); host.hidden = !window.ReelsBoard || !(isDirector() || state.person === C.REELS_OWNER); if (host.hidden) return;
    board ||= window.ReelsBoard.mount(host, { onMove: reelMove, onRename: reelRename, onAdd: reelAdd, onReject: p => reelDrop(p, true), onDelete: p => reelDrop(p, false) });
    const hw = isDirector() ? hwByPlan(state.rows.filter(r => r.date === todayKst())) : state.dirHw || {};
    board.update({ items: state.reelPlan, today: todayKst(), hwDate: row => hw['plan:' + row]?.date || '', readOnly: readOnly() });
  }

  const CARD_DEFAULT = { L: ['주간고정', '데일리고정', '배치예정', '팔로업'], R: ['변동업무', 'pub', 'memo'] };
  // 직접 만든 카드: 시트 주인(state.person)별로 서버에 저장. 업무 행 구분은 '카드:id'
  const customCards = () => (state.customCards || {})[state.person] || [];
  const addCustomCards = (d, cards) => customCards().forEach(c => { const n = taskSection(d, { key: '카드:' + c.id, L: c.name }); n.classList.add('custom-card'); cards['c:' + c.id] = n; });
  async function saveCards(list, msg) { try { state.customCards = (await api.post({ action: 'cardsSave', who: state.person, cards: list })).cards || {}; toast(msg); renderReport(); } catch (e) { toast('카드 저장 실패: ' + e.message); } }
  function newCard() {
    const name = prompt('새 카드 이름 (예: Figo 영상)'); if (!name || !name.trim()) return;
    const id = Date.now().toString(36).slice(-8); saveCards([...customCards(), { id, name: name.trim().slice(0, 30) }], `「${name.trim()}」 카드를 만들었어요`);
  }
  // 원장님에게 숨길 워크시트 카드(모두에게 같은 값, 직접 만든 카드 제외). 정한 적이 없으면 팀 내부용 카드 셋. 화면만 가리고 권한은 그대로
  const DIR_HIDE = '원장님숨김';
  const dirHidden = () => new Set(state.customCards?.[DIR_HIDE]?.map(c => c.id) || ['dprog', 'dfu', 'dhwref']);
  async function toggleDirHidden(k) {
    const h = dirHidden(); h.delete('none'); h.has(k) ? h.delete(k) : h.add(k);
    try { state.customCards = (await api.post({ action: 'cardsSave', who: DIR_HIDE, cards: (h.size ? [...h] : ['none']).map(id => ({ id })) })).cards || {}; renderReport(); } // 'none' = 모두 보이기
    catch (e) { toast('저장하지 못했어요: ' + e.message); }
  }
  // 휴대폰에서는 참고용 카드를 접은 채 시작(펼친 상태는 기기에 기억)
  const isPhone = () => !!window.CalKit?.narrow(), MOBILE_FOLD = ['memo', 'dprog', 'dfu', 'dhwref', 'dmemo'];
  function cardColumns(cards, def = CARD_DEFAULT) {
    const hid = new Set(pref('cardHidden', [])), lay = pref('cardLayout', def), colors = pref('cardColors', {}), placed = new Set([...lay.L, ...lay.R]);
    const L = [...lay.L], Rr = [...lay.R]; Object.keys(cards).forEach(k => { if (!placed.has(k)) (/memo|pub|dhw/.test(k) ? Rr : L).push(k); });
    const wrap = el(`<div class="card-cols${state.cardEdit ? ' editing' : ''}"><div class="card-col" data-c="L"></div><div class="card-col" data-c="R"></div></div>`);
    [['L', L], ['R', Rr]].forEach(([c, keys]) => keys.forEach(k => { const n = cards[k]; if (!n || isDirector() && isBoss() && dirHidden().has(k)) return; n.dataset.card = k; if (hid.has(k)) { if (!state.cardEdit) return; n.classList.add('card-off'); }
      const col = colors[k]; if (col) { n.style.borderColor = col.border || ''; n.style.background = col.fill || ''; n.classList.add('tinted'); }
      if (state.cardEdit) cardEditControls(n, k, colors[k] || {});
      if (isPhone() && !state.cardEdit && !state.printAll && MOBILE_FOLD.includes(k)) foldable(n, 'mfold:' + k, '', true);
      wrap.querySelector(`[data-c="${c}"]`).append(n); }));
    if (state.cardEdit && !readOnly()) { const b = el('<button type="button" class="card-new">+ 새 카드 만들기</button>'); b.onclick = newCard; wrap.querySelector('[data-c="L"]').append(b); }
    return wrap;
  }
  const CARD_PASTELS = [['하늘', '#a8cbff', '#eef5ff'], ['민트', '#9be3c8', '#ecfaf4'], ['레몬', '#f5d97a', '#fffbea'], ['피치', '#ffc4a3', '#fff3ec'], ['로즈', '#f7b2c4', '#fff0f4'], ['라벤더', '#c9b8f5', '#f5f1ff'], ['세이지', '#b8d4a8', '#f3f8ef'], ['그레이', '#cfd6de', '#f6f7f9']];
  function cardEditControls(n, k, col) {
    const h = n.querySelector('h3'); if (!h) return;
    { const hid = new Set(pref('cardHidden', [])), b = el(`<button type="button" class="card-hide" aria-pressed="${hid.has(k)}">${hid.has(k) ? '보이기' : '숨기기'}</button>`);
      b.onclick = () => { hid.has(k) ? hid.delete(k) : hid.add(k); setPref('cardHidden', [...hid]); renderReport(); }; h.append(b); }
    if (isDirector() && !isBoss() && !readOnly() && !k.startsWith('c:')) { const on = dirHidden().has(k), b = el(`<button type="button" class="card-hide" aria-pressed="${on}">${on ? '원장님에게 보이기' : '원장님에게 숨기기'}</button>`); b.onclick = () => toggleDirHidden(k); h.append(b); }
    const g = el(`<span class="card-grip" title="끌어서 옮기기">${icon('drag', 18)}</span>`); h.prepend(g);
    if (k.startsWith('c:')) { // 직접 만든 카드: 이름 바꾸기·삭제
      const id = k.slice(2), c = customCards().find(x => x.id === id), acts = el('<span class="card-own"><button type="button" data-ren>이름 바꾸기</button><button type="button" class="danger" data-rm>카드 삭제</button></span>');
      acts.querySelector('[data-ren]').onclick = () => { const v = prompt('카드 이름', c?.name || ''); if (v && v.trim()) saveCards(customCards().map(x => x.id === id ? { ...x, name: v.trim().slice(0, 30) } : x), '카드 이름을 바꿨어요'); };
      acts.querySelector('[data-rm]').onclick = () => { const n2 = state.rows.filter(r => r.section === '카드:' + id).length;
        if (n2) return toast(`이 카드에 업무 ${n2}개가 있어요. 다른 칸으로 옮기거나 지운 뒤 삭제해 주세요`);
        ask('카드를 삭제할까요?', { ok: '삭제', danger: true }).then(ok => ok && saveCards(customCards().filter(x => x.id !== id), '카드를 삭제했어요')); };
      h.append(acts);
    }
    // 파스텔 팔레트(테두리·채우기 한 쌍) 먼저, 세밀하게 고르고 싶으면 옆의 직접 선택
    const pal = el(`<span class="card-palette" role="group" aria-label="파스텔 색">${CARD_PASTELS.map(([name, b, f]) => `<button type="button" title="${name}" aria-label="${name}" style="background:${f};border-color:${b}" data-b="${b}" data-f="${f}"></button>`).join('')}</span>`);
    pal.onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; n.style.borderColor = b.dataset.b; n.style.background = b.dataset.f; n.classList.add('tinted'); const all = pref('cardColors', {}); all[k] = { border: b.dataset.b, fill: b.dataset.f }; setPref('cardColors', all); renderReport(); };
    h.append(pal);
    const pick = el(`<span class="card-colors"><label title="테두리 색">테두리 <input type="color" value="${col.border || '#e5e8eb'}"></label><label title="채우기 색">채우기 <input type="color" value="${col.fill || '#ffffff'}"></label><button type="button" class="card-reset">기본</button></span>`);
    const [bi, fi] = pick.querySelectorAll('input'), saveC = v => { const all = pref('cardColors', {}); if (v) all[k] = v; else delete all[k]; setPref('cardColors', all); };
    bi.oninput = () => { n.style.borderColor = bi.value; n.classList.add('tinted'); }; fi.oninput = () => { n.style.background = fi.value; n.classList.add('tinted'); };
    bi.onchange = fi.onchange = () => saveC({ border: bi.value, fill: fi.value });
    pick.querySelector('.card-reset').onclick = () => { saveC(null); renderReport(); };
    h.append(pick);
    g.onpointerdown = e => { // 카드 끌어서 순서·칸 바꾸기: 카드가 손을 따라 떠다니고(좌우 칸 포함), 들어갈 자리는 점선 칸으로
      e.preventDefault(); const r0 = n.getBoundingClientRect(), dx = e.clientX - r0.left, dy = e.clientY - r0.top;
      const ph = el('<div class="card-ph"></div>'); ph.style.height = r0.height + 'px'; n.after(ph);
      Object.assign(n.style, { position: 'fixed', left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', zIndex: 90, pointerEvents: 'none' }); n.classList.add('card-lift'); dragOn(true);
      const move = ev => { n.style.left = ev.clientX - dx + 'px'; n.style.top = ev.clientY - dy + 'px';
        const t = document.elementFromPoint(ev.clientX, ev.clientY), over = t?.closest('[data-card]'), col = t?.closest('.card-col');
        if (over && over !== n) { const r = over.getBoundingClientRect(); over[ev.clientY < r.top + r.height / 2 ? 'before' : 'after'](ph); } else if (col && !over) col.append(ph); markZone(zoneOf(ph));
        if (ev.clientY < 80) scrollBy(0, -14); else if (ev.clientY > innerHeight - 80) scrollBy(0, 14); };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); ['position', 'left', 'top', 'width', 'zIndex', 'pointerEvents', 'transform'].forEach(k => n.style[k] = ''); n.classList.remove('card-lift'); dragOn(false); markZone(null); ph.replaceWith(n);
        const cols = n.closest('.card-cols'); setPref('cardLayout', { L: [...cols.querySelectorAll('[data-c="L"] > [data-card]')].map(x => x.dataset.card), R: [...cols.querySelectorAll('[data-c="R"] > [data-card]')].map(x => x.dataset.card) }); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    };
  }
  function taskSection(d, s) {
    const all = rowsFor(d, s.key), done = all.filter(isDone).length;
    const lopts = { doneLast: true, defaultStatus: s.key === '변동업무' ? 'doing' : 'todo' };
    // 마케터 모두의 변동업무: 선순위(위) · 후순위(아래)로 나눠 드래그로 옮긴다(원장님 제외)
    const split = s.key === '변동업무' && !C.PEOPLE.find(p => p.name === state.person)?.director;
    const body = split ? (() => { const w = el('<div class="prio-split"></div>'); [['선순위', 'prio-high'], ['후순위', 'prio-low']].forEach(([c, cls]) => { const n = rowsFor(d, s.key, c).length; w.append(el(`<h4 class="prio-head ${cls}">${c} <small>${n}</small></h4>`), itemList(d, s.key, c, lopts)); }); return w; })() : itemList(d, s.key, undefined, lopts);
    const node = sec(s.L, body);
    node.id = 'sec-' + s.key; node.querySelector('h3').insertAdjacentHTML('beforeend', all.length ? ` <small class="sec-count">${done}/${all.length}</small>` : ''); if (!all.length) node.classList.add('sec-empty'); // 빈 카드는 0/0 대신 흐리게
    if (false && s.key === '팔로업' && !readOnly()) { // shortcut: 섹션 메모는 항목별 메모로 대체(코드·데이터 보관)
      const has = !!cellText(d, '팔로업메모', '').trim(), mb = el(`<button type="button" class="fu-memo-btn${has ? ' has' : ''}" aria-haspopup="dialog">메모${has ? ' •' : ''}</button>`);
      mb.onclick = () => openFollowMemo(d); node.querySelector('h3').append(mb);
    }
    return node;
  }
  // 말풍선 메모: 누르면 바로 커서, 입력하는 대로 저장, 바깥 클릭·Esc로 닫힘
  // 태그 칩을 누르면 바로 편집 (표시 이름·색·설명·삭제). 태그 관리 탭 대신
  document.addEventListener('click', e => {
    const c = e.target.closest('.cat[data-tag]'); if (!c || c.closest('.tag-card,.tag-pop,.print-shared') || isBoss()) return;
    e.preventDefault(); e.stopPropagation(); tagPop(c, c.dataset.tag);
  }, true);
  function tagPop(anchor, t) {
    document.querySelector('.tag-pop')?.remove();
    const cur = state.tags[t] || {};
    const pop = el(`<form class="tag-pop" role="dialog" aria-label="${esc(t)} 태그 편집"><div class="tp-head"><span class="cat" style="${tagStyle(t)}">${esc(tagLabel(t))}</span><code>${esc(t)})</code></div>
      <input name="label" placeholder="표시 이름" value="${esc(cur.label || '')}" maxlength="20" aria-label="표시 이름">
      <div class="swatches" role="radiogroup" aria-label="색">${Object.entries(TAG_COLORS).map(([k, c]) => `<label title="${k}"><input type="radio" name="color" value="${k}"${cur.color === k ? ' checked' : ''}><span style="background:${c[0]};border-color:${c[1]}"></span></label>`).join('')}</div>
      <input name="desc" placeholder="설명" value="${esc(cur.desc || '')}" maxlength="60" aria-label="설명">
      <div class="tp-acts"><button type="button" class="tp-del">태그 삭제</button><button class="primary">저장</button></div></form>`);
    document.body.append(pop); placePop(pop, anchor); pop.label.focus();
    const close = () => { pop.remove(); removeEventListener('pointerdown', off, true); }, off = e => { if (!pop.contains(e.target)) close(); };
    setTimeout(() => addEventListener('pointerdown', off, true), 0);
    pop.onkeydown = e => { if (e.key === 'Escape') close(); };
    pop.onsubmit = async e => { e.preventDefault(); try { const j = await api.post({ action: 'tagSave', tag: t, label: pop.label.value.trim(), color: pop.color.value || '', desc: pop.desc.value.trim() }); state.tags = Object.fromEntries((j.tags || []).map(x => [x.tag, x])); toast(`${t} 태그를 저장했습니다`); close(); render(); } catch (err) { toast(err.message); } };
    pop.querySelector('.tp-del').onclick = () => { close(); tagTrash('tagDelete', t); };
  }
  function memoBubble(anchor, r, ro = false, key = 'end') {
    document.querySelector('.memo-bubble')?.remove();
    const b = anchor.getBoundingClientRect(), pop = el(`<div class="memo-bubble" role="dialog" aria-label="${esc(r.text)} 메모"><textarea rows="4" aria-label="항목 메모" placeholder="이 항목 메모 (자동 저장)"></textarea><small>자동 저장 · Esc로 닫기</small></div>`);
    const ta = pop.querySelector('textarea'); ta.value = r[key] || ''; let t; if (ro) { ta.readOnly = true; pop.querySelector('small').textContent = '보기 전용 · 이 사람만 고칠 수 있어요'; }
    const flush = () => { clearTimeout(t); const v = ta.value.trim(); if (!ro && v !== (r[key] || '')) { updateRow(r, { [key]: v }); anchor.classList.toggle('has', !!v); anchor.title = v || '메모'; } };
    ta.oninput = () => { clearTimeout(t); t = setTimeout(flush, 700); };
    const close = () => { flush(); pop.remove(); removeEventListener('pointerdown', off, true); anchor.focus(); };
    const off = e => { if (!pop.contains(e.target) && e.target !== anchor) close(); };
    pop.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    document.body.append(pop);
    const left = Math.max(8, Math.min(innerWidth - 288, b.left + b.width / 2 - 140)); placePop(pop, { getBoundingClientRect: () => ({ left, top: b.top, bottom: b.bottom }) }, { gap: 10 }); pop.style.setProperty('--tail', (b.left + b.width / 2 - left) + 'px');
    setTimeout(() => addEventListener('pointerdown', off, true), 0); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function openFollowMemo(d) {
    const dlg = el(`<dialog class="code-dlg fu-memo-dlg" aria-labelledby="fuMemoT"><h2 id="fuMemoT">팔로업 메모</h2><textarea rows="10" aria-label="팔로업 메모" placeholder="팔로업 진행 상황, 연락할 사람, 다음 액션 등을 적어 두세요. 자동 저장됩니다."></textarea><div class="tr-acts"><small class="muted">자동 저장 · 다음 근무일로 이어집니다</small><button type="button" class="primary">닫기</button></div></dialog>`);
    const ta = dlg.querySelector('textarea'); ta.value = cellText(d, '팔로업메모', ''); let t;
    const flush = () => { clearTimeout(t); if (ta.value !== cellText(d, '팔로업메모', '')) setCellText(d, '팔로업메모', '', ta.value); };
    ta.oninput = () => { clearTimeout(t); t = setTimeout(flush, 800); };
    dlg.querySelector('.primary').onclick = () => dlg.close();
    dlg.onclose = () => { flush(); dlg.remove(); renderReport(); };
    document.body.append(dlg); dlg.showModal(); ta.focus();
  }
  function sectionChips(d) { // 섹션 바로가기 칩: 남은 개수 표시
    const nav = el('<nav class="sec-chips" aria-label="섹션 바로가기"></nav>');
    const hidC = new Set(pref('cardHidden', []));
    mySections().filter(s => !hidC.has(s.key)).forEach(s => {
      const left = rowsFor(d, s.key).filter(r => !isDone(r)).length;
      const b = el(`<button type="button">${esc(s.L)}<b>${left}</b></button>`);
      b.setAttribute('aria-label', `${s.L} 남은 업무 ${left}건으로 이동`);
      b.onclick = () => $('sec-' + s.key)?.querySelector('.sec-toggle[aria-expanded=false]')?.click() || $('sec-' + s.key)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      nav.append(b);
    });
    if (state.calendar) { const b = el('<button type="button">이번 주 발행</button>'); b.onclick = () => { $('sec-pub')?.querySelector('.sec-toggle[aria-expanded=false]')?.click(); $('sec-pub')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; nav.append(b); }
    dragScroll(nav);
    return nav;
  }
  // 가로로 넘치는 칩 줄: 마우스로 잡아 좌우로 끌기 + 세로 휠로 가로 이동 (끌었으면 클릭 무시)
  function dragScroll(n) {
    let x0 = null, s0 = 0, moved = false;
    n.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = n.scrollLeft; moved = false; });
    addEventListener('pointermove', e => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 4) { moved = true; n.classList.add('dragging-x'); } n.scrollLeft = s0 - dx; });
    addEventListener('pointerup', () => { x0 = null; setTimeout(() => n.classList.remove('dragging-x'), 0); });
    n.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    n.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && n.scrollWidth > n.clientWidth) { n.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  }
  /* ---------- 원장님 워크시트: 월~토 시트, 월~일 달력(휴일 색) ---------- */
  function cellGrid(d, section, keys, cls, mode) {
    const g = el(`<div class="${cls}"></div>`);
    keys.forEach(([col, label]) => {
      const c = el(`<div class="cell"><h4>${esc(label)}</h4></div>`);
      if (mode === 'list') c.append(itemList(d, section, col, { noStatus: true }));
      else c.append(textarea('', cellText(d, section, col), v => setCellText(d, section, col, v), ''));
      g.append(c);
    });
    return g;
  }
  const DIR_COLS = [['원개블', '원개블'], ['그외', '추가 업무'], ['릴스촬영', '내부 촬영 리스트']]; // 시트 열 값(원개블/그외/릴스촬영)은 그대로
  const planLink = (row, ref) => /^https?:/.test(ref || '') ? ref : `https://docs.google.com/spreadsheets/d/1onONNURdaBteNOeEP4VGANBYLQHlipe451M4rnKqBLo/edit#gid=1655414943&range=L${row}`;
  // 숙제 배치: 그날 원장님 시트에 행으로 기록(원장님숙제, '종료' 칸에 plan:행번호 연결)
  function assignHomework(p, col, quiet) {
    if (state.rows.some(r => r.date === state.sel && r.section === '원장님숙제' && r.end === 'plan:' + p.row)) return quiet || toast('이미 배치된 숙제입니다');
    addRow({ date: state.sel, section: '원장님숙제', col, text: p.title, status: 'todo', start: '', end: 'plan:' + p.row }); if (quiet) return; render();
    toast(`"${p.title}" 숙제로 배치했습니다`);
  }
  // 미배치 레퍼런스 배치: 숙제(오늘 원장님 영상숙제로) / 릴스촬영(원장님 내부 촬영 리스트에 링크와 함께) / 기각. 누르는 즉시 목록에서 빼서 여러 번 눌러도 한 번만
  const kindLabel = k => k === '영어' ? '글로벌' : '국내';
  // 영상 기획 한 줄(숙제 리스트 · 미배치 레퍼런스): 내부 촬영 리스트와 같은 모양. 제목 바로 고치기(시트 제목도), 🔗 누르면 팝업, 끌어서 숙제 칸에 놓기
  function planRow(p, extra = '', o = {}) {
    const it = el(`<div class="row hw-item plan-row"${o.select ? '' : ' draggable="true"'}>${o.select ? '' : `<span class="drag" aria-hidden="true">${icon('drag', 16)}</span>`}</div>`);
    if (o.select) { const t = el('<div class="tx"></div>'); t.textContent = p.title; it.append(t); }
    else it.append(editTitle(p.title, async v => { const prev = p.title; p.title = v;
      try { await api.post({ action: 'reelsTitle', row: p.row, title: v }); cacheSet('reelsPlan', state.reelPlan); toast('이름을 바꿨습니다'); } catch (e) { p.title = prev; renderReport(); toast('저장하지 못했어요: ' + e.message); } }, { selectAll: true }));
    const link = /^https?:/.test(p.ref || '') ? p.ref : planLink(p.row, '');
    it.append(el(`<span class="row-link"><a class="rl-open" href="${esc(link)}" target="_blank" rel="noopener" title="${esc(link)}" aria-label="${esc(p.title)} 링크 열기">${LINK_SVG}</a></span>`));
    it.insertAdjacentHTML('beforeend', `<small class="hw-kind ${p.kind === '영어' ? 'k-global' : 'k-local'}">${kindLabel(p.kind)}</small>${extra}`);
    if (!o.select) { const del = el(`<button type="button" class="del plan-del" title="삭제 (휴지통 14일)" aria-label="${esc(p.title)} 삭제">${icon('x', 14)}</button>`); del.onclick = () => reelDrop(p, false); it.append(del); }
    if (!o.select) { it.ondragstart = e => { if (e.target.closest?.('.tx')) return e.preventDefault(); e.dataTransfer.setData('text/hw', String(p.row)); e.dataTransfer.effectAllowed = 'copy'; it.classList.add('dragging'); }; it.ondragend = () => it.classList.remove('dragging'); }
    return it;
  }
  async function placeRefs(list, t, colOf) {
    list = list.filter(p => !p._busy && p.type === '미배치'); if (!list.length) return;
    if (t === '기각' && !await ask(list.length > 1 ? `${list.length}개` : `"${list[0].title}"`, { title: '레퍼런스를 기각할까요?', ok: '기각', danger: true })) return;
    list.forEach(p => { p._busy = true; p._prev = p.type; p.type = t === '기각' ? '기각' : t; state.refPick?.delete(p.row); });
    render();
    let ok = 0;
    for (const p of list) {
      try {
        if (t === '기각') { await api.post({ action: 'reelsReject', row: p.row }); state.reelPlan = state.reelPlan.filter(x => x !== p); }
        else await api.post({ action: 'reelsType', row: p.row, type: t });
        p.at = todayKst(); if (t === '숙제') { p.type = '숙제'; assignHomework(p, colOf(p), true); }
        if (t === '릴스촬영') addRow({ date: state.sel, section: '원장님리스트', col: '릴스촬영', text: p.title, status: 'todo', start: 'plan:' + p.row, end: /^https?:/.test(p.ref || '') ? p.ref : '' });
        ok++;
      } catch (e) { p.type = p._prev; toast(`"${p.title}" 배치하지 못했어요: ${e.message}`); }
      p._busy = false;
    }
    cacheSet('reelsPlan', state.reelPlan);
    if (ok) toast(`${ok > 1 ? ok + '개를 ' : ''}${{ 기각: '기각했습니다', 릴스촬영: '내부 촬영 리스트에 넣었습니다', 숙제: '오늘 숙제로 배치했습니다' }[t]}`);
    render();
  }
  // 내부 촬영 리스트·숙제를 완료하면 미스타전 릴스 업무에 '촬영 완료'로 넘긴다. 영상 기획에 행이 없으면 먼저 만들고(plan:행) 이 행에 연결해 둔다
  const reelSynced = new Set();
  async function reelShotSync(r, on) {
    const key = r.section === '원장님숙제' ? 'end' : 'start', link = r.section === '원장님숙제' ? r.start : r.end;
    let plan = (String(r[key] || '').match(/^plan:(\d+)/) || [])[1];
    reelSynced.add(r.id); while (r._syncing) await r._syncing; // 같은 행을 두 번 연결하지 않게(완료 직후 다시 그리기와 겹칠 때)
    plan = (String(r[key] || '').match(/^plan:(\d+)/) || [])[1]; let release; r._syncing = new Promise(f => release = f);
    try {
      if (!plan) { if (!on) return; const j = await api.post({ action: 'reelsAdd', title: r.text, kind: r.col === '영어' ? '영어' : '국내', type: '내부촬영' }); if (!j.row) return; plan = String(j.row); state.reelPlan.push({ row: j.row, title: r.text, kind: r.col === '영어' ? '영어' : '국내', type: '내부촬영', shot: false, edit: false, at: todayKst(), ref: '' }); updateRow(r, { [key]: 'plan:' + plan }); }
      await homeworkShot({ row: plan, title: r.text, ref: /^https?:/.test(link || '') ? link : '' }, on);
    } catch (e) { toast('미스타전 릴스 업무 연동 실패: ' + e.message); }
    finally { r._syncing = null; release(); }
  }
  async function homeworkShot(p, on) {
    const x = 'shot' in p ? p : state.reelPlan.find(y => String(y.row) === String(p.row)); if (x) { x.shot = on; x.at = todayKst(); paintBoard(); }
    try {
      await api.post({ action: 'reelsStep', row: p.row, step: '촬영', on });
      const owner = C.REELS_OWNER, d = todayKst(); if (!owner) return;
      const rows = (await api.get({ who: owner, from: d, to: d })).rows, r = rows.find(x => x.col === 'plan:' + p.row);
      const steps = new Set(String(r?.start || '').split(',').filter(Boolean)); on ? steps.add('촬영') : steps.delete('촬영');
      const start = REEL_STEPS.filter(x => steps.has(x)).join(','), status = steps.size === REEL_STEPS.length ? 'done' : steps.size ? 'doing' : 'todo';
      await api.post({ action: 'upsert', who: owner, rows: [r ? { ...r, start, status } : { id: newId(d), date: d, section: '릴스업무', col: 'plan:' + p.row, text: p.title, start, end: p.ref, status }] });
      toast(on ? `촬영 완료로 표시했습니다 (영상 기획 · ${disp(owner)} 릴스)` : '촬영 표시를 취소했습니다');
    } catch (e) { toast('연동 실패: ' + e.message); }
  }
  function renderDirectorReport(d, box) {
    const items = col => rowsFor(d, '원장님리스트', col), pct = l => l.length ? Math.round(l.filter(isDone).length / l.length * 100) : 0;
    const all = DIR_COLS.flatMap(([c]) => items(c));
    const bar = (label, l) => `<div class="dir-prog"><div class="project-progress-label"><span>${esc(label)} · ${l.filter(isDone).length}/${l.length}</span><b>${pct(l)}%</b></div><div class="project-track" role="progressbar" aria-label="${esc(label)} 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(l)}"><span style="width:${pct(l)}%"></span></div></div>`;
    const cards = {};
    cards.dprog = sec('진행률', el(`<div class="dir-progs">${bar('전체', all)}${DIR_COLS.map(([c, l]) => bar(l, items(c))).join('')}</div>`));
    const g = el('<div class="dir-lists dir-stack"></div>');
    DIR_COLS.forEach(([col, label]) => { const c = el(`<div class="cell"><h4>${esc(label)}</h4></div>`); c.append(itemList(d, '원장님리스트', col, { doneLast: true, defaultStatus: 'todo' })); g.append(c); });
    cards.dlist = sec('원장님 업무리스트업', g);
    if (d === todayKst() && !readOnly()) state.rows.filter(r => r.date === d && isDone(r) && !reelSynced.has(r.id) && ((r.section === '원장님리스트' && r.col === '릴스촬영' && !String(r.start).startsWith('plan:')) || (r.section === '원장님숙제' && !String(r.end).startsWith('plan:'))))
      .forEach(r => { reelSynced.add(r.id); reelShotSync(r, true); }); // 이미 완료해 둔 촬영도 미스타전 릴스 업무로
    cards.dfu = taskSection(d, { key: '팔로업', L: '팔로업 리스트' }); // 일간보고서와 같은 방식(하위 업무·진행률·메모)
    addCustomCards(d, cards);
    // 원장님 숙제: 위 = 그날 배치된 숙제(시트 행, 미완료는 다음 날로 이월) / 아래 = 영상 기획 '숙제' 전체 목록(끌어 올리거나 '배치')
    const HW_COLS = [['영어', '영상숙제(글로벌)'], ['영상', '영상숙제']], colOf = p => p.kind === '영어' ? '영어' : '영상';
    const hw = el('<div class="dir-lists dir-stack dir-hw"></div>');
    HW_COLS.forEach(([col, label]) => {
      const c = el(`<div class="cell hw-drop" data-col="${col}"><h4>${esc(label)}</h4></div>`);
      c.append(itemList(d, '원장님숙제', col, { doneLast: true, defaultStatus: 'todo' }));
      c.ondragover = e => { if (e.dataTransfer.types.includes('text/hw')) { e.preventDefault(); c.classList.add('drop-on'); } };
      c.ondragleave = () => c.classList.remove('drop-on');
      c.ondrop = e => { e.preventDefault(); c.classList.remove('drop-on'); const p = state.reelPlan.find(x => String(x.row) === e.dataTransfer.getData('text/hw')); if (!p) return; if (p.type === '미배치') placeRefs([p], '숙제', () => col); else assignHomework(p, col); };
      hw.append(c);
    });
    const assigned = new Set(state.rows.filter(r => r.date === d && r.section === '원장님숙제').map(r => r.end)), pool = state.reelPlan.filter(p => p.type === '숙제' && !p.shot && !assigned.has('plan:' + p.row));
    const back = el(`<div class="cell hw-pool"><h4>숙제 리스트 · 영상 기획 <small>${pool.length}개 · 위로 끌어 올리거나 '배치'를 누르세요</small></h4>
      <form class="hw-new"><input name="title" placeholder="새 숙제 영상 제목 (영상 기획에 '숙제'로 추가돼요)" maxlength="200" aria-label="새 숙제 영상 제목" required><select name="kind" aria-label="타겟팅"><option value="국내">국내</option><option value="영어">글로벌</option></select><button class="primary">숙제 추가</button></form>
      <p class="hw-how">콘텐츠 스튜디오 → 영상 기획에서 <b>방식</b>을 「숙제」로 고른 영상(아직 촬영·업로드 전)도 여기에 모여요.</p></div>`);
    back.querySelector('.hw-new').onsubmit = async e => { e.preventDefault(); const f = e.target, btn = f.querySelector('button'); btn.disabled = true;
      try { const j = await api.post({ action: 'reelsAdd', title: f.title.value.trim(), kind: f.kind.value, type: '숙제' }); if (!j.row) throw new Error('기획 행을 찾지 못했습니다');
        state.reelPlan.push({ row: j.row, title: f.title.value.trim(), kind: f.kind.value, type: '숙제', shot: false, at: todayKst(), ref: '' }); cacheSet('reelsPlan', state.reelPlan); toast('영상 기획에 숙제로 추가했어요. 위로 끌어 올리거나 「배치」를 누르세요'); renderReport(); }
      catch (err) { toast('추가하지 못했어요: ' + err.message); btn.disabled = false; } };
    pool.forEach(p => {
      const it = planRow(p, `<button type="button" class="hw-assign">배치</button>`);
      it.querySelector('.hw-assign').onclick = () => assignHomework(p, colOf(p));
      back.append(it);
    });
    if (!pool.length) back.append(el('<p class="muted">배치할 숙제가 없습니다.</p>'));
    hw.append(back);
    cards.dhw = sec('원장님 숙제', hw);
    // 미배치 레퍼런스: 자동 수집한 링크가 먼저 모이는 곳. 숙제·내부 촬영 리스트로 보내거나 기각(여러 개 골라 한 번에도)
    const refs = state.reelPlan.filter(p => p.type === '미배치' && !p.shot), picked = state.refPick || (state.refPick = new Set()), selMode = !!state.refSelect;
    [...picked].forEach(r => { if (!refs.some(p => p.row === r)) picked.delete(r); });
    const rb = el(`<div class="ref-pool${selMode ? ' selecting' : ''}"><p class="hw-how">인스타 레퍼런스방에서 모은 링크예요. 제목을 눌러 별명으로 고치고(Enter), 🔗 를 누르면 영상이 떠요. 숙제 칸으로 끌어 놓거나 버튼으로 배치하세요.</p></div>`);
    if (selMode && refs.length) {
      const bar = el(`<div class="ref-bulk"><button type="button" class="ref-all">${picked.size === refs.length ? '전체 해제' : '전체 선택'}</button><span class="ref-n">${picked.size}개 선택</span><span class="ref-acts"><button type="button" data-t="숙제"${picked.size ? '' : ' disabled'}>숙제</button><button type="button" data-t="릴스촬영"${picked.size ? '' : ' disabled'}>내부 촬영</button><button type="button" data-t="기각" class="ref-no"${picked.size ? '' : ' disabled'}>기각</button></span></div>`);
      bar.querySelector('.ref-all').onclick = () => { const all = picked.size === refs.length; picked.clear(); if (!all) refs.forEach(p => picked.add(p.row)); renderReport(); };
      bar.querySelectorAll('[data-t]').forEach(b => b.onclick = () => placeRefs(refs.filter(p => picked.has(p.row)), b.dataset.t, colOf));
      rb.append(bar);
    }
    refs.forEach(p => {
      const on = picked.has(p.row), it = selMode ? planRow(p, '', { select: true }) : planRow(p, '<span class="ref-acts"><button type="button" data-t="숙제">숙제</button><button type="button" data-t="릴스촬영">내부 촬영</button><button type="button" data-t="기각" class="ref-no">기각</button></span>');
      it.classList.add('ref-item'); it.classList.toggle('picked', on);
      if (selMode) { it.prepend(el(`<span class="ref-check" aria-hidden="true">${on ? '✓' : ''}</span>`)); it.setAttribute('role', 'checkbox'); it.setAttribute('aria-checked', String(on)); it.tabIndex = 0;
        const toggle = e => { e.preventDefault(); on ? picked.delete(p.row) : picked.add(p.row); renderReport(); };
        it.onclick = toggle; it.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') toggle(e); }; }
      else it.querySelectorAll('[data-t]').forEach(b => b.onclick = () => placeRefs([p], b.dataset.t, colOf));
      rb.append(it);
    });
    if (!refs.length) rb.append(el('<p class="muted">새로 들어온 레퍼런스가 없습니다.</p>'));
    cards.dhwref = sec('미배치 레퍼런스', rb); cards.dhwref.querySelector('h3').insertAdjacentHTML('beforeend', ` <small class="sec-count">${refs.length}</small>`);
    if (refs.length) { const sb = el(`<button type="button" class="ref-select${selMode ? ' on' : ''}" aria-pressed="${selMode}">${selMode ? '완료' : '선택'}</button>`); sb.onclick = () => { state.refSelect = !selMode; picked.clear(); renderReport(); }; cards.dhwref.querySelector('h3').append(sb); }
    const memo = sec('메모', textarea('memo', cellText(d, '메모', ''), v => setCellText(d, '메모', '', v), '메모')); memo.classList.add('memo-sec'); cards.dmemo = memo;
    Object.entries(cards).forEach(([k, n]) => { n.id = 'sec-' + k; });
    box.append(cardColumns(cards, { L: ['dprog', 'dlist', 'dfu'], R: ['dhwref', 'dhw', 'dmemo'] }));
    box.querySelectorAll('textarea').forEach(autosize);
  }


  const readOnly = () => !!state.dir.me && ((!isDirector() && state.person !== state.dir.me) || !canEdit(isDirector() ? 'director' : 'daily')); // 남의 보고서 또는 보기 전용 권한
  function renderReport() {
    const d = state.sel, box = $('report'); box.innerHTML = ''; paintBoard();
    box.classList.toggle('readonly', readOnly()); $('timeline').classList.toggle('readonly', readOnly());
    if (!state.rows.some(r => r.date === d)) {
      box.append(el(`<div class="empty-note">${fmtDate(d)} 보고서가 비어 있습니다.<br><button id="emptyCarry" class="primary">직전 근무일 항목 가져오기</button> <button id="emptyNew">빈 보고서 시작</button></div>`));
      $('emptyCarry').onclick = carryForward;
      $('emptyNew').onclick = () => { addRow({ date: d, section: '메모', text: ' ' }); render(); };
      return;
    }
    if (readOnly()) box.append(el(`<div class="ro-banner">${esc(disp(state.person))}님 보고서 · 보기 전용 (각자 자기 보고서만 고칠 수 있어요)</div>`));
    box.append(el(`<div class="titlebar" style="--tb-bg:${C.PEOPLE.find(p => p.name === state.person)?.color || '#191f28'}"><span role="heading" aria-level="1">${isDirector() ? '원장님 워크시트' : '업무보고 및 회의록'}</span><span class="meta">${fmtDate(d)} · ${esc(disp(state.person))}</span></div>`));
    applyMainW();
    if (isDirector()) return renderDirectorReport(d, box);
    box.append(sectionChips(d));
    const cards = {};
    mySections().forEach(s => { cards[s.key] = taskSection(d, s); });
    addCustomCards(d, cards);
    const pub = publishingFor(d) || el(`<div class="pub-wait">${loadCalendar.err ? `콘텐츠 캘린더를 불러오지 못했어요 <small>${esc(loadCalendar.err)}</small> <button type="button" class="more">다시 불러오기</button>` : '콘텐츠 캘린더 불러오는 중…'}</div>`);
    pub.querySelector?.('.pub-wait .more, .more')?.addEventListener('click', () => { loadCalendar.err = ''; loadCalendar(); renderReport(); });
    cards.pub = sec('이번 주 발행', pub); cards.pub.id = 'sec-pub'; if (!state.cardEdit && !state.printAll) foldable(cards.pub, 'pubFold', pub.querySelectorAll('.pub-date').length); // 카드 편집·인쇄 때는 항상 펼침
    const memo = sec('메모 · 회의록', textarea('memo', cellText(d, '메모', ''), v => setCellText(d, '메모', '', v), '메모')); memo.classList.add('memo-sec'); memo.id = 'sec-memo'; cards.memo = memo;
    box.append(cardColumns(cards));
    box.querySelectorAll('textarea').forEach(autosize);
  }

  async function carryForward() { // 복사 규칙은 서버(generateDay_) 한 곳에만 있다
    const d = state.sel;
    if (!(await ask(`완료 업무와 타임라인은 제외하고, 데일리 고정업무는 시작 전으로 초기화돼요.`, { title: `직전 근무일 항목을 ${d.slice(5).replace('-', '/')}로 가져올까요?`, ok: '가져오기' }))) return;
    const j = await api.post({ action: 'generate', date: d, force: true }).catch(e => (toast(e.message), null));
    if (!j) return;
    if (!j.src) return toast('가져올 이전 보고서가 없습니다');
    state.rows.push(...j.rows); render(); toast(`${j.src} 항목 ${j.rows.length}개를 가져왔습니다`);
  }


  /* ---------- 완료 업무 모아보기(A4): 완료일 기준 범위 선택, 사람마다 브라우저에 저장, 인쇄 포함 여부도 저장 ---------- */
  const prefKey = k => `${k}:${state.person}`;
  const pref = (k, def) => { try { const v = localStorage[prefKey(k)]; return v == null ? def : JSON.parse(v); } catch { return def; } };
  const setPref = (k, v) => { try { localStorage[prefKey(k)] = JSON.stringify(v); } catch {} };
  const doneRange = () => pref('doneRange', null) || { from: weekStart(todayKst()), to: todayKst() };
  const DONE_SECS = new Set([...TASK_KEYS, '원장님리스트', '원장님숙제']);
  async function loadDone() {
    const { from, to } = doneRange(), key = [state.person, from, to].join('|');
    if (state.doneKey === key) return renderDone();
    state.doneKey = key; state.doneRows = null; state.doneSlow = false; renderDone();
    clearTimeout(loadDone.t); loadDone.t = setTimeout(() => { if (state.doneKey === key && !state.doneRows) { state.doneSlow = true; renderDone(); } }, 8000); // 오래 걸리면 안내·다시 시도
    try { const j = await api.get({ from: shiftDate(from, -7), to }); if (state.doneKey === key) { state.doneRows = j.rows; renderDone(); } } // 완료일 기준이라 조금 앞 날짜부터 읽는다
    catch (e) { if (state.doneKey === key) { state.doneRows = []; renderDone(); toast('완료 업무를 불러오지 못했습니다: ' + e.message); } }
  }
  function renderDone() {
    const box = $('donePage'); if (!box) return;
    const { from, to } = doneRange(), printOn = pref('printDone', false);
    const src = [...(state.doneRows || []), ...state.rows], parentOf = r => src.find(x => x.id === r.col); // 하위 업무도 완료 목록에 (부모 제목과 함께)
    const all = src.filter(r => (DONE_SECS.has(r.section) || isTaskSec(r.section) || r.section === '하위업무') && isDone(r));
    // 같은 업무(원본id)가 여러 날에 복사돼 있으면: 완료일이 적힌 줄(가장 최근 것)을 쓰고, 없으면 처음 완료로 보인 날
    const pick = new Map(); all.forEach(r => { const k = r.origin || r.id, c = String(r.completed || '').slice(0, 10), cur = pick.get(k);
      if (!cur || (c && !cur.strong) || (c && cur.strong && r.date > cur.r.date) || (!c && !cur.strong && r.date < cur.r.date)) pick.set(k, { r, strong: !!c, c: c || r.date }); });
    const latest = new Map(); pick.forEach(({ r, c }, k) => { if (c >= from && c <= to) latest.set(k, { ...r, _c: c }); });
    const byDay = {}; [...latest.values()].forEach(r => (byDay[r._c] = byDay[r._c] || []).push(r));
    const days = Object.keys(byDay).sort().reverse();
    box.innerHTML = `<div class="titlebar" style="--tb-bg:${C.PEOPLE.find(p => p.name === state.person)?.color || '#191f28'}"><span>완료 업무</span><span class="meta">${esc(disp(state.person))}</span></div>
      <div class="done-bar"><button type="button" class="done-range" aria-haspopup="dialog" aria-label="완료일 범위 ${fmtDate(from)} ~ ${fmtDate(to)}">📅 ${+from.slice(5, 7)}.${+from.slice(8)} ~ ${+to.slice(5, 7)}.${+to.slice(8)}</button><span class="sec-count">${latest.size}건</span>
      <label class="print-pick" title="인쇄 버튼을 누를 때 이 페이지도 함께 출력"><input type="checkbox"${printOn ? ' checked' : ''}><span class="dot-check" aria-hidden="true"></span>인쇄에 포함</label></div>`;
    box.querySelector('.print-pick input').onchange = e => { setPref('printDone', e.target.checked); box.classList.toggle('print-on', e.target.checked); };
    box.classList.toggle('print-on', printOn);
    box.querySelector('.done-range').onclick = e => openRangePicker(e.currentTarget);
    if (!state.doneRows) { const n = el(`<div class="empty-note" role="status">${state.doneSlow ? '응답이 늦어지고 있어요. <button type="button" class="link-btn">다시 시도</button>' : SKEL(3)}</div>`);
      n.querySelector('button')?.addEventListener('click', () => { state.doneKey = ''; loadDone(); }); return box.append(n); }
    if (!days.length) return box.append(el('<div class="empty-note">이 기간에 완료한 업무가 없습니다.</div>'));
    days.forEach(d => {
      const g = el(`<section class="sec done-day"><h3>${fmtDate(d)} <small class="sec-count">${byDay[d].length}건</small></h3></section>`);
      byDay[d].forEach(r0 => { const pr = r0.section === '하위업무' && parentOf(r0), r = pr ? { ...r0, text: `${pr.text} -> ${r0.text}` } : r0; // 하위 업무: '상위 항목 -> 하위 항목'
        const m = r.text.match(CAT_RE), rest = m && r.text.slice(m[0].length);
        g.append(el(`<div class="row done"><span class="pst">${statusIcon('done')}</span><div class="tx">${rest ? `<span class="cat" data-tag="${esc(m[1])}" style="${tagStyle(m[1])}">${esc(tagLabel(m[1]))}</span> ` : ''}${esc(rest || r.text)}</div><small class="done-sec">${esc(r.section === '하위업무' ? (TASK_SECTIONS.find(x => x.key === pr?.section)?.L || '하위 업무') + ' · 하위' : TASK_SECTIONS.find(x => x.key === r.section)?.L || r.section)}</small></div>`)); });
      box.append(g);
    });
  }
  // 여행 예약처럼: 시작일 → 종료일 순서로 누르면 범위가 정해진다
  // 날짜 팝업 틀(완료일 범위 · 보고서 날짜 공통): 버튼 아래, 자리가 모자라면 위로. 바깥 클릭·Esc 로 닫힘
  function calPop(anchor, label) {
    document.querySelector('.range-pop')?.remove();
    const pop = el(`<div class="range-pop" role="dialog" aria-label="${label}"></div>`); document.body.append(pop);
    const a = anchor.getBoundingClientRect(); pop.style.top = a.bottom + 6 + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - 340, a.left)) + 'px';
    const fit = () => { const h = pop.offsetHeight, below = innerHeight - a.bottom - 14, above = a.top - 14; pop.style.top = (h > below && above > below ? Math.max(8, a.top - 6 - h) : Math.min(a.bottom + 6, innerHeight - h - 8)) + 'px'; };
    requestAnimationFrame(fit); new MutationObserver(fit).observe(pop, { childList: true });
    const close = () => { pop.remove(); removeEventListener('pointerdown', outside, true); };
    const outside = e => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
    addEventListener('pointerdown', outside, true); pop.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); anchor.focus(); } });
    return { pop, close };
  }
  const calHead = month => `<div class="rp-head"><button type="button" data-m="-1" aria-label="이전 달">‹</button><b>${+month.slice(0, 4)}년 ${+month.slice(5, 7)}월</b><button type="button" data-m="1" aria-label="다음 달">›</button></div>
        <div class="rp-dow">${WD.map(w => `<span>${w}</span>`).join('')}</div>`;
  const calDays = month => { const start = sunStart(month + '-01'), out = []; for (let i = 0; i < 42; i++) { const d = shiftDate(start, i); if (i >= 35 && !d.startsWith(month)) break; out.push(d); } return out; };
  const calMove = (month, n) => { const d = new Date(month + '-01T00:00:00'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  function openDayPicker(anchor) { // 보고서 날짜 고르기(오늘까지)
    const today = todayKst(), sel = state.sel || today, { pop, close } = calPop(anchor, '보고서 날짜 선택'); let month = sel.slice(0, 7);
    const paint = () => { pop.innerHTML = `${calHead(month)}<div class="rp-grid">${calDays(month).map(d => `<button type="button" data-d="${d}" class="${d.startsWith(month) ? '' : 'out'}${d === sel ? ' edge' : ''}${d === today ? ' today' : ''}"${d > today ? ' disabled' : ''}>${+d.slice(8)}</button>`).join('')}</div><div class="rp-presets"><button type="button" data-d="${today}">오늘로</button></div>`; if (month >= today.slice(0, 7)) pop.querySelector('[data-m="1"]').disabled = true; };
    pop.onclick = e => { const m = e.target.closest('[data-m]'), b = e.target.closest('[data-d]'); if (m) { month = calMove(month, +m.dataset.m); paint(); pop.querySelector(`[data-m="${m.dataset.m}"]:not(:disabled)`)?.focus(); } else if (b) { close(); showDate(b.dataset.d); } };
    paint(); (pop.querySelector('.edge') || pop.querySelector('button')).focus({ preventScroll: true });
  }
  function openRangePicker(anchor) {
    let { from, to } = doneRange(), pick = null, month = (to || todayKst()).slice(0, 7);
    const { pop, close } = calPop(anchor, '완료일 범위 선택');
    const paint = () => {
      let cells = ''; for (const d of calDays(month)) {
        const lo = pick || from, hi = pick ? pick : to, inR = d >= lo && d <= hi;
        cells += `<button type="button" data-d="${d}" class="${d.startsWith(month) ? '' : 'out'}${inR ? ' in' : ''}${d === lo ? ' edge' : ''}${d === hi ? ' edge' : ''}${d === todayKst() ? ' today' : ''}">${+d.slice(8)}</button>`; }
      pop.innerHTML = `${calHead(month)}<div class="rp-grid">${cells}</div>
        <p class="rp-hint">${pick ? '끝 날짜를 고르세요' : '시작 날짜를 고르세요'}</p>
        <div class="rp-presets"><button type="button" data-p="w">이번 주</button><button type="button" data-p="m">이번 달</button><button type="button" data-p="l">지난달</button><button type="button" data-p="30">최근 30일</button></div>`;
    };
    const apply = (f, t) => { setPref('doneRange', { from: f, to: t }); close(); loadDone(); };
    pop.onclick = e => {
      const m = e.target.closest('[data-m]'); if (m) { month = calMove(month, +m.dataset.m); return paint(); }
      const p = e.target.closest('[data-p]'); if (p) { const t = todayKst(), k = p.dataset.p;
        if (k === 'w') return apply(weekStart(t), t); if (k === 'm') return apply(t.slice(0, 8) + '01', t); if (k === '30') return apply(shiftDate(t, -29), t);
        const lm = new Date(t.slice(0, 8) + '01T00:00:00'); lm.setDate(0); return apply(iso(lm).slice(0, 8) + '01', iso(lm)); }
      const b = e.target.closest('[data-d]'); if (!b) return;
      if (!pick) { pick = b.dataset.d; return paint(); }
      const [f, t] = [pick, b.dataset.d].sort(); apply(f, t);
    };
    pop.onpointerover = e => { const b = e.target.closest('[data-d]'); if (!pick || !b) return; pop.querySelectorAll('[data-d]').forEach(x => { const d = x.dataset.d, [lo, hi] = [pick, b.dataset.d].sort(); x.classList.toggle('in', d >= lo && d <= hi); }); };
    paint();
  }
  /* ---------- timeline ---------- */
  // 마케팅 공용 캘린더 일정 알림 끄고 켜기: 접속한 사람(state.dir.me)별 설정. 계정 설정 동기화로 다른 기기에도 따라감, 다른 사람에겐 영향 없음
  const muteKey = k => `${k}@${state.dir.me || state.person || ''}`;
  const calMuteAll = () => { try { return localStorage[muteKey('calMuteAll')] === '1'; } catch { return false; } };
  const calMuted = () => { try { return new Set(JSON.parse(localStorage[muteKey('calMute')] || '[]')); } catch { return new Set(); } };
  const remOff = id => calMuteAll() || calMuted().has(String(id));
  const BELL = (off, sz = 14) => `<svg viewBox="0 0 20 20" width="${sz}" height="${sz}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3a4.5 4.5 0 0 0-4.5 4.5c0 3.5-1.5 5-2 5.5h13c-.5-.5-2-2-2-5.5A4.5 4.5 0 0 0 10 3z"/><path d="M8.3 15.5a1.8 1.8 0 0 0 3.4 0"/>${off ? '<path d="M3 3l14 14"/>' : ''}</svg>`;
  function setCalMute(id, off) { const m = calMuted(); off ? m.add(String(id)) : m.delete(String(id)); try { localStorage[muteKey('calMute')] = JSON.stringify([...m].slice(-400)); } catch {} }
  const PX = 48; // 1시간 높이
  const STEP = 30; // 타임라인 기본 단위(분)
  const TL_COLORS = { blue: ['#e8f3ff', '#1b64da'], green: ['#e6f6ee', '#0a7a4a'], orange: ['#fff3e6', '#b35300'], purple: ['#f0ebff', '#5b3cc4'], pink: ['#ffeef6', '#b0236a'], grey: ['#f2f4f6', '#4e5968'] };
  // 보이는 시간대: 기본 07:00~20:00(마지막 칸 20시), 그보다 이르거나 늦게 끝나는 블록이 있으면 그만큼 늘림
  let H0 = C.TIMELINE[0], H1 = 21;
  const yToMin = (y, g) => Math.max(H0 * 60, Math.min(H1 * 60, Math.floor((H0 * 60 + (y / g.clientHeight) * (H1 - H0) * 60) / STEP) * STEP));
  const tlTip = el('<div class="tl-tip" role="tooltip" hidden></div>'); document.body.append(tlTip);
  document.addEventListener('mouseover', e => {
    const b = e.target.closest?.('.tl-block:not(.ghost)'); if (!b) { tlTip.hidden = true; return; }
    const sm = b.querySelector('small'), title = (b.querySelector('.tl-t')?.textContent || [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')).trim();
    tlTip.innerHTML = `<b>${esc(title || b.title)}</b>${sm ? `<span>${esc(sm.textContent.replace(/\n/g, ' '))}</span>` : ''}`; tlTip.hidden = false;
    const r = b.getBoundingClientRect(); tlTip.style.left = Math.max(8, Math.min(innerWidth - 288, r.left - 290 > 8 ? r.left - 290 : r.right + 8)) + 'px'; tlTip.style.top = Math.max(8, Math.min(innerHeight - 80, r.top)) + 'px';
  });
  function place(b, start, end) {
    const s = toMin(start), e = toMin(end), h = Math.max(14, (e - s) / 60 * PX - 2);
    b.style.top = ((s - H0 * 60) / 60 * PX) + 'px'; b.style.height = h + 'px';
    b.classList.toggle('tl-min', h < 26); b.classList.toggle('tl-mid', h >= 26 && h < 44); // 높이에 맞춰 글자 배치(짧으면 한 줄)
  }
  // 현재 시각 선: 오늘 타임라인에만, 30초마다 따라 내려감
  function moveNow(n = document.querySelector('.tl-now')) {
    if (!n) return;
    const k = new Date(Date.now() + 9 * 36e5), m = k.getUTCHours() * 60 + k.getUTCMinutes();
    n.hidden = m < H0 * 60 || m > H1 * 60; n.style.top = ((m - H0 * 60) / 60 * PX) + 'px'; n.lastChild.textContent = toTime(m);
  }
  setInterval(() => moveNow(), 30000);
  // 원장님 타임라인: 캘린더에 불러온 공용 일정(mktEvents, 편집·주기 갱신 반영)을 우선, 그 날짜가 범위 밖이면 따로 받은 teamTL
  const dirTL = () => { const m = state.mktEvents || [], ds = m.map(r => r.date).sort(); return ds.length && ds[0] <= state.sel && state.sel <= ds[ds.length - 1] ? m : state.teamTL || []; };
  let tlDragging = false;
  const refreshTL = () => { if (state.sel && !tlDragging) renderTimeline(); }; // 공용 일정이 바뀌면(편집·다른 팀원 변경 주기 반영) 타임라인도 같이
  function renderTimeline() {
    const box = $('timeline'), scrollX = box.querySelector('.tl-scroll')?.scrollLeft || 0; box.innerHTML = '';
    box.append(el(`<div class="tl-head"><span>타임라인 <small>${esc(state.sel.slice(5))}</small></span><button id="tlAdd" class="more">+ 블록</button></div>`));
    const evEnd = r => r.end || toTime(Math.min(toMin(r.start) + 60, 23 * 60 + 59)); // 종료 시각 없는 공용 일정은 1시간 블록으로
    const tlEvs = () => (isDirector() ? dirTL() : state.shared).filter(r => r.section === '일정' && r.date === state.sel && r.start && isFinite(toMin(r.start)));
    { const evs = [...tlEvs(), ...rowsFor(state.sel, '타임라인')]
        .flatMap(r => [toMin(r.start), toMin(evEnd(r))]).filter(m => isFinite(m));
      H0 = Math.max(0, Math.min(C.TIMELINE[0], ...evs.map(m => Math.floor(m / 60)))); H1 = Math.min(24, Math.max(21, ...evs.map(m => Math.floor(m / 60) + 1))); }
    const grid = el('<div class="tl-grid"></div>'); grid.style.height = (H1 - H0) * PX + 'px';
    for (let h = H0; h < H1; h++) grid.append(el(`<div class="tl-hour"><span>${pad(h)}:00</span></div>`));
    if (!isDirector() && state.dir.me !== DIRECTOR_WHO && H0 <= 19 && H1 > 19) { const o = el('<div class="tl-off" aria-hidden="true"><span>퇴근 19:00</span></div>'); o.style.top = (19 - H0) * PX + 'px'; grid.append(o); } // 마케터만: 퇴근 시각 표시
    if (state.sel === todayKst()) { const n = el('<div class="tl-now" aria-hidden="true"><i></i><b></b></div>'); grid.append(n); moveNow(n); }
    // 공용 캘린더의 회의(시간 있는 일정)는 모두의 타임라인에 같은 색으로 표시, 수정은 공용 일정 편집기로
    if (isDirector()) { // 원장님 워크시트: 마케터 개인 타임라인은 숨기고 마케팅 공용 회의(시간 있는 일정)만
      const sel = state.sel;
      if (state.teamTLDate !== sel) {
        state.teamTLDate = sel; state.teamTL = [];
        api.get({ who: SHARED, from: sel, to: sel }).then(j => { if (state.teamTLDate === sel && isDirector()) { state.teamTL = j.rows; renderTimeline(); } }).catch(() => {});
      }
    }
    tlEvs().forEach(r => {
      const end = evEnd(r), b = el(`<div class="tl-block tl-shared${isDone(r) ? ' done' : ''}" title="공통 일정 ${esc(r.start)}~${esc(end)}"><span class="tl-t">${esc(r.text)}</span><small>공통 · ${esc(r.start)}~${esc(end)}</small></div>`);
      { const ec = TL_COLORS[evColor(r)]; if (ec) Object.assign(b.style, { background: ec[0], color: ec[1], borderLeftColor: ec[1] }); } // 캘린더에서 고른 색 그대로
      place(b, r.start, end); b.onclick = () => isDirector() || readOnly() ? bigPeek(`공통 · ${r.start}~${end}`, r.text) : openEditor(r, b); grid.append(b);
    });
    rowsFor(state.sel, '타임라인').forEach(r => {
      const c = TL_COLORS[String(r.col).replace('c:', '')], b = el(`<div class="tl-block" title="${esc(r.start)}~${esc(r.end)} ${esc(r.text)}"><span class="tl-t">${esc(r.text)}</span><small>${esc(r.start)}~${esc(r.end)}</small></div>`);
      if (c) Object.assign(b.style, { background: c[0], color: c[1], borderLeft: `3px solid ${c[1]}` });
      place(b, r.start, r.end); b._r = r;
      if (!readOnly()) { b.onpointerdown = e => startMove(e, r, b, grid); b.onclick = () => { if (!b.moved) openEditor(r, b); }; }
      grid.append(b);
    });
    layoutLanes(grid);
    grid.onpointerdown = e => { // 빈 곳에서 드래그 → 새 블록 (마우스만; 터치는 + 블록 버튼)
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.tl-block') || readOnly()) return;
      const rect = grid.getBoundingClientRect(); const m0 = yToMin(e.clientY - rect.top, grid);
      const ghost = el('<div class="tl-block ghost"><small></small></div>'); grid.append(ghost); grid.setPointerCapture(e.pointerId);
      let m1 = m0;
      const span = () => { const s = Math.min(m0, m1), en = Math.min(H1 * 60, Math.max(m0, m1) + STEP); return [s, en]; }; // 누른 칸부터 끝 칸까지(30분 단위)
      const upd = ev => { m1 = yToMin(ev.clientY - rect.top, grid); const [s, en] = span(); place(ghost, toTime(s), toTime(en)); ghost.firstChild.textContent = `${toTime(s)} ~ ${toTime(en)} · ${(en - s) / 60}시간`; };
      upd(e);
      grid.onpointermove = upd;
      const clear = () => { grid.onpointermove = grid.onpointerup = grid.onpointercancel = null; };
      grid.onpointercancel = () => { clear(); ghost.remove(); };
      grid.onpointerup = () => {
        clear();
        const [s, en] = span(), at = ghost.getBoundingClientRect(); ghost.remove();
        openEditor({ date: state.sel, section: '타임라인', start: toTime(s), end: toTime(en), text: '' }, { getBoundingClientRect: () => at }, true);
      };
    };
    const scroll = el('<div class="tl-scroll"></div>'); scroll.append(grid); box.append(scroll); scroll.scrollLeft = scrollX;
    $('tlAdd').onclick = () => openEditor({ date: state.sel, section: '타임라인', ...nearSlot(), text: '' }, null, true);
  }
  // 시간이 겹치는 블록(내 블록·공통 일정)은 최대 3칸으로 나란히. 넓은 블록이 좁은 블록을 덮지 않게.
  function layoutLanes(grid) {
    const blocks = [...grid.querySelectorAll('.tl-block:not(.tl-team):not(.ghost)')].map(b => ({ b, s: parseFloat(b.style.top), e: parseFloat(b.style.top) + parseFloat(b.style.height) })).sort((x, y) => x.s - y.s || y.e - x.e);
    let group = [], end = -1, peak = 1;
    const flush = () => { const n = Math.max(1, ...group.map(g => g.lane + 1)); peak = Math.max(peak, n); group.forEach(g => Object.assign(g.b.style, { left: `calc(44px + ${g.lane} * (100% - 46px) / ${n})`, width: `calc((100% - 46px) / ${n} - 2px)`, right: 'auto' })); group = []; };
    blocks.forEach(x => {
      if (x.s >= end) { flush(); end = -1; }
      const used = group.filter(g => g.e > x.s).map(g => g.lane); let lane = 0; while (used.includes(lane)) lane++;
      x.lane = lane; group.push(x); end = Math.max(end, x.e);
    });
    flush();
    grid.style.minWidth = peak > 1 ? `${46 + peak * 60}px` : '';
  }
  function startMove(e, r, b, grid) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    e.stopPropagation(); b.moved = false; tlDragging = true;
    const y0 = e.clientY, s0 = toMin(r.start), dur = toMin(r.end) - s0;
    b.setPointerCapture(e.pointerId);
    b.onpointermove = ev => {
      const dm = Math.round(((ev.clientY - y0) / PX * 60) / STEP) * STEP;
      if (Math.abs(ev.clientY - y0) > 3) b.moved = true;
      const s = Math.max(H0 * 60, Math.min(H1 * 60 - dur, s0 + dm)); b.dataset.s = s; place(b, toTime(s), toTime(s + dur)); b.querySelector('small').textContent = `${toTime(s)}~${toTime(s + dur)}`;
    };
    const clear = () => { b.onpointermove = b.onpointerup = b.onpointercancel = null; tlDragging = false; };
    b.onpointercancel = () => { clear(); if (b.moved) renderTimeline(); };
    b.onpointerup = () => {
      clear();
      if (b.moved) { const s = +b.dataset.s; updateRow(r, { start: toTime(s), end: toTime(s + dur) }); renderTimeline(); }
    };
  }
  // 일정 글에 적힌 시간 읽기: "09시", "12시 반", "10시 15분", "9시~11시", "14시 /" 등. 1~7시는 오후로 본다. 시간이 하나일 때만 글자에서 지운다.
  function parseTimeText(raw) {
    const T = /(\d{1,2})\s*시\s*(반|(\d{1,2})\s*분)?/g, hits = [...String(raw).matchAll(T)];
    if (!hits.length) return null;
    const hm = m => { let h = +m[1], mi = m[2] === '반' ? 30 : +(m[3] || 0); if (h >= 1 && h <= 7) h += 12; return h > 23 || mi > 59 ? null : h * 60 + mi; };
    const s0 = hm(hits[0]); if (s0 == null) return null;
    const range = hits.length === 2 && /^\s*[~\-–]\s*$/.test(raw.slice(hits[0].index + hits[0][0].length, hits[1].index));
    if (hits.length > 1 && !range) return null; // 시간이 여러 개(변경 메모 등)면 건드리지 않음
    const e0 = range ? hm(hits[1]) : s0 + 60;
    let text = raw.slice(0, hits[0].index) + raw.slice((range ? hits[1] : hits[0]).index + (range ? hits[1] : hits[0])[0].length);
    text = text.replace(/^\s*-?\s*\d{1,2}\s*\([월화수목금토일]\)\s*/, '').replace(/^[\s\/·,\-]+|[\s\/·,\-]+$/g, '').replace(/\s*\/\s*\/\s*/g, ' / ').replace(/\s{2,}/g, ' ').trim();
    return { start: toTime(s0), end: toTime(Math.min(e0 ?? s0 + 60, 23 * 60 + 59)), text: text || raw.trim() };
  }
  const REPEAT = { w: 7, '2w': 14, m: 'm' };
  // shortcut: 일정의 '순서' 칸에 "반복규칙 ext" 를 함께 저장 (예: "w ext"). 빈 값은 서버가 무시하므로 지울 때는 '-'
  const ruleOf = r => String(r.order || '').split(' ').find(t => REPEAT[t]) || '';
  const isExt = r => String(r.order || '').split(' ').includes('ext');
  const baseOf = r => String(r.order || '').split(' ').find(t => t.startsWith('b:'))?.slice(2) || ''; // 고정 일정을 이번 회차만 옮겼을 때의 원래 날짜
  const isInt = r => String(r.order || '').split(' ').includes('int');
  const evColor = r => String(r.order || '').split(' ').find(t => t.startsWith('c:'))?.slice(2) || ''; // 일정 색 (순서 칸에 c:색)
  const nextDate = (d, rule) => { if (rule !== 'm') return shiftDate(d, REPEAT[rule]); const t = new Date(d + 'T00:00:00'); t.setMonth(t.getMonth() + 1); return iso(t); };
  // 반복 일정을 완료하면 다음 회차를 만든다(이미 있으면 만들지 않음)
  function spawnNext(r) {
    if (!ruleOf(r) || !isDone(r)) return;
    const d = nextDate(baseOf(r) || r.date, ruleOf(r)), key = r.origin || r.id; // 이번 회차만 옮긴 경우 원래 날짜 기준
    if (state.shared.some(x => x.section === r.section && x.date === d && (x.origin || x.id) === key)) return;
    const { id, ...rest } = r;
    addRow({ ...rest, date: d, status: '', completed: '', origin: key, order: String(rest.order || '').split(' ').filter(t => !t.startsWith('b:')).join(' ') || '-' });
    toast(`다음 일정(${d.slice(5).replace('-', '/')})을 만들었습니다`);
  }
  // 새 일정 기본 시각: 지금과 가장 가까운 30분 단위부터 1시간
  const nearSlot = () => { const k = new Date(Date.now() + 9 * 36e5), m = Math.min(23 * 60, Math.round((k.getUTCHours() * 60 + k.getUTCMinutes()) / 30) * 30); return { start: toTime(m), end: toTime(m + 60) }; };
  let editing = null;
  function openEditor(r, anchor, isNew) {
    editing = { r, isNew };
    const p = $('blockEditor'); p.classList.remove('hidden');
    $('beTitle').value = r.text; $('beStart').value = r.start; $('beEnd').value = r.end;
    $('beDelete').classList.toggle('hidden', !!isNew);
    const isEv = ['일정', '원장님일정'].includes(r.section), isTl = r.section === '타임라인';
    $('beColorWrap').hidden = !isTl && !isEv;
    if (isTl || isEv) { const cur = (isTl ? String(r.col || '').replace('c:', '') : evColor(r)) || 'blue'; $('beColorWrap').innerHTML = '색 ' + Object.entries(TL_COLORS).map(([k, c]) => `<label title="${k}"><input type="radio" name="beColor" value="${k}"${k === cur ? ' checked' : ''}><span style="background:${c[0]};border-color:${c[1]}"></span></label>`).join(''); }
    $('beRepeatWrap').hidden = !isEv; $('beExtWrap').hidden = !isEv; $('beRepeat').value = isEv ? ruleOf(r) : ''; $('beExt').checked = isEv && isExt(r); $('beInt').checked = isEv && isInt(r);
    $('beWhoWrap').hidden = r.section !== '일정'; if (r.section === '일정') $('beWho').innerHTML = ['공용', ...marketers().map(p => p.name)].map(n => `<option value="${esc(n)}"${n === (r.col || '공용') ? ' selected' : ''}>${n === '공용' ? '마케팅 공용 (모두)' : esc(disp(n))}</option>`).join(''); // 공용은 모든 담당자 필터에 보임
    { const on = r.section === '일정' && !isNew && !isDirector(); $('beAlarmWrap').hidden = !on; if (on) { $('beAlarm').checked = !calMuted().has(String(r.id)); $('beAlarm').disabled = calMuteAll(); $('beAlarmNote').textContent = calMuteAll() ? '캘린더 오른쪽 위에서 전체 알림이 꺼져 있어요' : '아침 요약·30분 전 알림 · 나에게만 적용'; } }
    $('beCopyWrap').hidden = !!isNew; $('beCopyDate').value = shiftDate(r.date, 7);
    placePop(p, anchor, { side: true, gap: 10 }); p.scrollTop = 0;
    $('beTitle').focus({ preventScroll: true });
  }
  function closeEditor() { $('blockEditor').classList.add('hidden'); editing = null; }
  addEventListener('pointerdown', e => { if (editing && !$('blockEditor').contains(e.target) && !e.target.closest('.sc-add,.sc-ev,.tl-block,.tl-grid')) closeEditor(); }, true);
  $('beCancel').onclick = closeEditor;
  $('beAlarm').onchange = e => { if (!editing) return; setCalMute(editing.r.id, !e.target.checked); toast(e.target.checked ? '이 일정 알림을 켰어요' : '이 일정 알림을 껐어요 (나에게만)'); renderShared(); };
  // 복제: 날짜와 대상 캘린더(마케팅 공용 / 원장님 / 내 타임라인)를 골라 같은 내용으로 새로 만든다
  $('beCopy').onclick = async () => {
    if (!editing) return;
    const r = editing.r, d = $('beCopyDate').value, to = $('beCopyTo').value;
    if (!d) return toast('복제할 날짜를 고르세요');
    const text = $('beTitle').value.trim() || r.text, start = normTime($('beStart').value), end = normTime($('beEnd').value);
    if (to === 'me') { if (!start || !end) return toast('타임라인은 시작·종료 시각이 필요합니다'); const row = { id: newId(d), date: d, section: '타임라인', col: '', status: '', text, start, end }; if (d === state.sel) state.rows.push(row); await save([row]); }
    else { const who = to, section = to === '원장님' ? '원장님일정' : '일정', row = { id: newId(d), date: d, section, col: to === '원장님' ? '' : state.person, status: '', text, start, end };
      await api.post({ action: 'upsert', rows: [row], who }); if ((to === '원장님') === isDirector()) state.shared.push({ ...row, _who: who }); }
    toast(`${d.slice(5).replace('-', '/')} ${to === 'me' ? '내 타임라인' : to === '원장님' ? '원장님 캘린더' : '마케팅 공용'}에 복제했습니다`);
    closeEditor(); renderShared(); renderTimeline();
  };
  $('beSave').onclick = () => {
    if (!editing) return;
    const text = $('beTitle').value.trim(), start = normTime($('beStart').value), end = normTime($('beEnd').value);
    if (!text) return toast('내용을 입력하세요');
    if (['beStart', 'beEnd'].some(id => $(id).value.trim() && !normTime($(id).value))) return toast('시각은 0930, 14 처럼 24시로 입력하세요');
    if (editing.r.section === '타임라인' && (!start || !end)) return toast('시작과 종료 시각을 입력하세요');
    if ((end && !start) || (start && end && toMin(end) <= toMin(start))) return toast('종료 시각이 시작보다 뒤여야 합니다');
    let t = { text, start, end };
    if (['일정', '원장님일정'].includes(editing.r.section)) { const p = parseTimeText(text); if (p) t = { text: p.text, start: p.start, end: p.end }; } // "09시 내부회의" → 09:00~10:00 내부회의
    const pick = document.querySelector('input[name=beColor]:checked')?.value || 'blue';
    if (editing.r.section === '타임라인') t.col = 'c:' + pick;
    if (editing.r.section === '일정') t.col = $('beWho').value;
    if (['일정', '원장님일정'].includes(editing.r.section)) t.order = [$('beRepeat').value, $('beExt').checked && 'ext', $('beInt').checked && 'int', pick !== 'blue' && 'c:' + pick, $('beRepeat').value && baseOf(editing.r) && 'b:' + baseOf(editing.r)].filter(Boolean).join(' ') || '-'; // shortcut: 일정 행은 '순서' 칸에 반복 규칙(w/2w/m)을 저장, 일정 정렬은 시각으로 하므로 겹치지 않음
    if (editing.isNew) addRow({ ...editing.r, ...t }); else updateRow(editing.r, t);
    state.ext = null; // 대시보드 외부 미팅 다시 받기
    closeEditor(); renderTimeline(); renderShared();
  };
  $('beDelete').onclick = () => { if (editing && !editing.isNew) deleteRow(editing.r); closeEditor(); renderTimeline(); renderShared(); };
  // 시각 직접 입력(24시): 9 → 09:00, 930 → 09:30, 1415 → 14:15, 14:5 → 14:05, 9.30·9시30분도 받음. 잘못되면 '' 
  const normTime = v => {
    const d = String(v).replace(/[^0-9:.시]/g, '').replace(/[.시]/g, ':');
    let h, m;
    if (d.includes(':')) [h, m] = d.split(':').map(x => +x || 0);
    else if (d.length <= 2) [h, m] = [+d, 0];
    else [h, m] = [+d.slice(0, -2), +d.slice(-2)];
    return d && h <= 24 && m < 60 && !(h === 24 && m) ? pad(h) + ':' + pad(m) : '';
  };
  console.assert(normTime('9') === '09:00' && normTime('930') === '09:30' && normTime('1415') === '14:15' && normTime('14:5') === '14:05' && normTime('9시30') === '09:30' && normTime('25') === '' && normTime('') === '', 'normTime');
  ['beStart', 'beEnd'].forEach(id => {
    $(id).onfocus = e => e.target.select(); // 들어가면 바로 덮어쓰기
    $(id).oninput = e => { const v = e.target.value; if (/^\d{4}$/.test(v) && normTime(v)) { e.target.value = normTime(v); if (id === 'beStart') { e.target.blur(); $('beEnd').focus(); } } }; // 1330 → 13:30, 시작이면 종료로
    $(id).onblur = e => {
      const v = e.target.value.trim(); if (!v) return;
      const t = normTime(v); if (!t) { toast('시각은 0930, 14 처럼 24시로 입력하세요'); return; }
      e.target.value = t;
      if (id === 'beStart' && (!normTime($('beEnd').value) || toMin(normTime($('beEnd').value)) <= toMin(t))) $('beEnd').value = toTime(Math.min(toMin(t) + 60, 24 * 60)); // 종료가 비었거나 앞이면 1시간 뒤로
    };
    $(id).onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter') { e.target.blur(); $('beSave').click(); } if (e.key === 'Escape') closeEditor(); };
  });
  $('beTitle').onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter') $('beSave').click(); if (e.key === 'Escape') closeEditor(); };

  /* ---------- content calendar ---------- */
  function parseCalendar(grid) {
    const title = (grid[2] || [])[1] || '';
    const month = parseInt(title) || new Date().getMonth() + 1;
    const days = {}; let cur = null;
    for (const r of grid) {
      const cells = r.slice(1, 8).map(c => String(c || ''));
      const nums = cells.map(c => /^\d{1,2}$/.test(c.trim()) ? +c : null);
      if (nums.some(n => n !== null) && cells.every((c, i) => nums[i] !== null || !c.trim())) { cur = nums; continue; }
      if (!cur) continue;
      cells.forEach((c, i) => { if (cur[i] && c.trim()) (days[cur[i]] ??= []).push(...c.split('\n').map(s => s.trim()).filter(Boolean)); });
    }
    return { month, days };
  }
  const chip = s => `<span class="chip ${/💚|💜|🧡/.test(s) ? 'blog' : s.includes('@') ? 'ig' : ''}" title="${esc(s)}">${esc(s)}</span>`;
  // 발행 링크: 콘텐츠 데이터(채널별 [날짜, 제목/캡션, 링크])에서 같은 날·같은 채널 게시물을 찾는다
  const PUB_CH = [[/원개블|원장/, 'won'], [/자사블|병원 블로그/, 'jasa'], [/티스토리/, 'tistory'], [/global|글로벌/i, 'global'], [/hongzz|홍크크/i, 'hongzz'], [/figo/i, 'figo'], [/arskin|아르스킨/i, 'arskin']];
  // 시트·RSS 제목에 섞인 &middot; &amp; 같은 HTML 엔티티를 글자로(esc 전에). textarea 는 스크립트를 실행하지 않는다
  const decodeEnt = s => { if (!/&[#\w]+;/.test(s)) return s; const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
  function pubLink(day, txt) {
    const cd = state.contentData; if (!cd) return '';
    const ch = PUB_CH.find(([re]) => re.test(txt))?.[1]; if (!ch || !cd[ch]) return '';
    const [y, m, d] = day.split('-').map(Number), key = `${y}. ${m}. ${d}`, same = cd[ch].filter(r => String(r[0]).trim() === key && /^https?:/.test(r[2]));
    const words = txt.split('|').pop().replace(/[^\p{L}\p{N}]/gu, ' ').split(/\s+/).filter(w => w.length > 1);
    return (same.find(r => words.some(w => String(r[1]).includes(w))) || same[0])?.[2] || '';
  }
  async function loadContentLinks() {
    if (loadContentLinks.done) return; loadContentLinks.done = true;
    const c = cacheGet('contentLinks'); if (c) { state.contentData = c; renderReport(); }
    try { const j = await api.get({ action: 'content' }); const slim = {}; ['hongzz', 'global', 'figo', 'arskin', 'won', 'jasa', 'tistory'].forEach(k => { slim[k] = (j[k] || []).slice(-60).map(r => [r[0], String(r[1]).slice(0, 80), r[2]]); });
      state.contentData = slim; cacheSet('contentLinks', slim); whenIdle('report', renderReport); } catch {}
  }
  // 이번 주(월~일) 발행 예정: 날짜와 내용만 한 줄씩 (콘텐츠 캘린더 시트에서)
  // 실제 발행 글(채널 시트: 날짜·제목·링크)도 함께 → 캘린더 시트를 안 채운 주에도 보인다
  const PUB_LABEL = { won: '💜 원개블', jasa: '💚 자사블', tistory: '🧡 티스토리', hongzz: '@hongzz', global: '@hongzz_global', figo: '@figo', arskin: '@arskin' };
  function publishingFor(d) {
    const c = state.calendar, cd = state.contentData; if (!c && !cd) return null;
    const ws = weekStart(d), items = [];
    for (let i = 0; i < 7; i++) {
      const day = shiftDate(ws, i), [y, m, dd] = day.split('-').map(Number), seen = new Set();
      if (c && m === c.month) (c.days[dd] || []).forEach(t => { const txt = t.replace(/^[^\p{L}\p{N}@]+/u, ''), url = pubLink(day, txt); if (url) seen.add(url); items.push({ day, txt, url }); });
      if (cd) Object.keys(PUB_LABEL).forEach(ch => (cd[ch] || []).forEach(r => {
        if (String(r[0]).trim() !== `${y}. ${m}. ${dd}` || !/^https?:/.test(r[2]) || seen.has(r[2])) return;
        seen.add(r[2]); items.push({ day, txt: `${PUB_LABEL[ch].replace(/^[^\p{L}\p{N}@]+/u, '')} | ${decodeEnt(String(r[1])).trim()}`, url: r[2] });
      }));
    }
    const lines = items.map(({ day, txt, url }) => { const [, m, dd] = day.split('-').map(Number);
      return `<li><span class="pub-date">${m}/${dd} (${WD[new Date(day + 'T00:00:00').getDay()]})</span>${url ? `<a class="pub-text" href="${esc(url)}" target="_blank" rel="noopener">${esc(txt)} <span aria-hidden="true">↗</span></a>` : `<span class="pub-text">${esc(txt)}</span>`}</li>`; });
    return el(`<ul class="week-pub">${lines.join('') || '<li class="note-empty">이번 주 발행 예정·발행 글이 없습니다</li>'}</ul>`);
  }


  /* ---------- print-only layout: 시트처럼 좌/우 항목을 한 줄씩 짝지은 표 (행 단위로만 페이지 분할) ---------- */


  /* ---------- shell ---------- */
  const CHEV = { l: '<path d="M12 4l-6 6 6 6"/>', r: '<path d="M8 4l6 6-6 6"/>', d: '<path d="M5 8l5 5 5-5"/>' }, chev = k => `<svg class="ds-ic" viewBox="0 0 20 20" aria-hidden="true">${CHEV[k]}</svg>`;
  function renderDatestrip() { // ‹ 오늘 12.24 (목) › 달력. 앞뒤는 근무일 단위, 오늘 뒤로는 못 감
    const s = $('datestrip'), today = todayKst(), d = state.sel || today, isToday = d === today, label = `${d.slice(5).replace('-', '.')} (${WD[new Date(d + 'T00:00:00').getDay()]})`;
    s.innerHTML = `<span class="ds-nav"><button type="button" class="ds-prev" aria-label="이전 근무일" title="이전 근무일">${chev('l')}</button><button type="button" class="ds-day${isToday ? ' today' : ''}" aria-haspopup="dialog" aria-label="${isToday ? '오늘 ' : ''}${label}, 날짜 고르기">${isToday ? '<b>오늘</b> ' : ''}<span>${label}</span>${chev('d')}</button><button type="button" class="ds-next" aria-label="다음 근무일" title="다음 근무일"${isToday ? ' disabled' : ''}>${chev('r')}</button></span>${isToday ? '' : '<button type="button" class="ds-today">오늘로</button>'}<button type="button" class="ds-cal" aria-haspopup="dialog"><svg class="ds-ic" viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M3 8h14M7 2v4M13 2v4"/></svg>달력</button>`;
    s.onclick = e => { const b = e.target.closest('button'); if (!b) return;
      if (b.matches('.ds-day,.ds-cal')) return openDayPicker(b);
      if (b.matches('.ds-today')) return showDate(today);
      const n = b.matches('.ds-prev') ? -1 : 1; let to = d; do to = shiftDate(to, n); while (to < today && !isWorkday(to));
      showDate(to > today ? today : to); s.querySelector(b.matches('.ds-prev') ? '.ds-prev' : '.ds-next')?.focus({ preventScroll: true }); };
  }
  function showDate(d) { // 이미 불러온 날이면 바로, 아니면 그날 기준으로 새로
    if (state.rows.length && state.dates.includes(d)) { state.sel = d; state.sharedAnchor = d; render(); loadShared(); } else goDay(d);
  }
  function goDay(d) {
    const today = todayKst(); if (d > today) d = today;
    state.dayAnchor = d && d < today ? d : ''; state.sel = d || today; state.sharedAnchor = state.sel; state.rows = []; renderDatestrip(); load();
  }
  const personInfo = () => C.PEOPLE.find(p => p.name === state.person);
  function openPerson(name) {
    if (name === state.person) return setView('daily');
    state.person = name; localStorage.person = name; state.rows = []; state.sel = null; state.expanded.clear(); setView('daily'); load();
  }
  function renderPeople() {
    const make = () => C.PEOPLE.filter(p => !p.director).map(p => {
      const b = el(`<button class="${p.name === state.person ? 'active' : ''}">${esc(p.label || p.name)}${p.sheet ? '' : '<small>연결 대기</small>'}</button>`);
      b.onclick = () => openPerson(p.name);
      return b;
    });
    $('subnav').replaceChildren(...make());
    // 모바일: 화면 이름 하나만 보이고 누르면 고르는 목록(기기 기본 선택창)
    const opts = isDirector() ? [['', '원장님 워크시트'], ['list', '숙제 목록']] : C.PEOPLE.filter(p => !p.director).map(p => [p.name, p.label || p.name]), cur = isDirector() ? '' : state.person;
    $('peopleM').innerHTML = `<span aria-hidden="true">${esc(opts.find(o => o[0] === cur)?.[1] || disp(cur))}${chev('d')}</span><select aria-label="${isDirector() ? '화면' : '사람'} 바꾸기">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    $('peopleM').querySelector('select').onchange = e => { const v = e.target.value; e.target.blur(); if (v === 'list') return setView('director'); if (v) openPerson(v); };
    paintBoard();
  }
  // 원장님 워크시트는 '원장님 숙제' 메뉴 아래에서 연다. 일간보고서를 누르면 직전 마케터로 돌아간다.
  function openDirSheet() {
    if (!isDirector()) { state.prevPerson = state.person; state.person = DIRECTOR_WHO; state.rows = []; state.sel = null; state.sharedAnchor = null; state.teamTLDate = null; }
    setView('daily'); load();
  }
  function leaveDirSheet() { state.person = state.prevPerson || C.DEFAULT_PERSON; state.rows = []; state.sel = null; state.sharedAnchor = null; load(); }

  async function pullRefresh() { // 당겨서 새로고침: 지금 화면 데이터를 서버에서 새로 받음(캐시는 그대로 먼저 보이고 뒤에서 교체)
    const v = state.view, H = window, jobs = [api.get({ action: 'boot' }).then(j => { boot.at = Date.now(); applyBoot(j); cacheBoot(j); }), loadNotifs()];
    if (v === 'daily') jobs.push(load());
    else if (v === 'calendar') jobs.push(H.ContentHub?.refresh());
    else if (v === 'revenue') jobs.push(H.RevenueHub?.refresh());
    else if (['trial', 'calls', 'stock'].includes(v)) jobs.push(H[{ trial: 'TrialHub', calls: 'CallsHub', stock: 'StockHub' }[v]]?.reload?.());
    else if (v === 'overtime' || v === 'offsheet') jobs.push(H.SheetHub?.reload?.(v));
    else if (v === 'clinic') { renderClinic.at = 0; jobs.push(renderClinic()); }
    else if (v === 'notice') jobs.push(loadNotices());
    else if (v === 'hospital') jobs.push(loadHospitalLeaves(true));
    else if (v === 'director') jobs.push(loadDirector());
    else if (v === 'team') jobs.push(loadTeam(todayKst()).then(() => state.view === 'team' && renderTeam()));
    else if (v === 'home') { if (state.ext) state.ext.at = 0; jobs.push(loadExtMeets(), loadDirector()); }
    const results = await Promise.allSettled(jobs);
    const failed = results.find(r => r.status === 'rejected');
    if (failed) throw new Error('새로고침에 실패했습니다. 연결을 확인하고 다시 시도해 주세요');
    if (state.view === v && ['home', 'team', 'me', 'settings'].includes(v)) setView(v);
  }
  window.appRefresh = pullRefresh;
  addEventListener('modechange', () => { // 관리자 ↔ 일반 유저 모드(mode-kit.js): 권한을 바꿔 끼우고 지금 화면을 다시 그림
    applyIdentity(applyIdentity.raw); state.hospFeed = null; loadLeaves();
    closeEditor(); document.querySelectorAll('.tr-pop,.xn-pop,.hosp-pop,.tag-pop').forEach(n => n.remove());
    { const p = document.querySelector('.slide-panel'); p?._releaseFocus?.(false); p?.remove(); }
    state.leaveMode = null; state.leaveOpen = false; state.ntEditId = null; state.selected.clear(); if (state.cardEdit) $('cardEdit').click();
    if (state.sel) render(); if (state.view && state.view !== 'daily') setView(state.view);
  });
  // 위쪽 버튼 자리: PC 일간보고서는 ☰ 오른쪽, 다른 화면은 오른쪽 위에 띄움. 모바일 일간보고서는 🔔 와 ⋯ 만 남기고 나머지(저장 상태·인쇄·모드·내 계정)는 ⋯ 안으로
  const narrow = matchMedia('(max-width:900px)');
  function placeTop() {
    const daily = state.view === 'daily', act = document.querySelector('.topbar .actions'), menu = $('toolMenu'), mode = $('modeBtn'), me = $('meBtn'), bell = $('bellBtn'), print_ = $('btnPrint');
    if (daily && narrow.matches) { menu.append(print_, mode, me); act.prepend(bell); }
    else { act.prepend(print_); (daily ? act : document.body).append(mode, me, bell); }
    [mode, me, bell].forEach(b => b.classList.toggle('floating', !daily)); me.classList.toggle('on', state.view === 'me');
    placeSave();
  }
  function placeSave() { // 모바일: 평소엔 ⋯ 안, 저장에 실패하면 화면에 바로 한 줄로
    const b = $('saveState'), bar = document.querySelector('.topbar');
    if (!narrow.matches) bar.querySelector('.actions').prepend(b); else if (saveState.failed.size) bar.append(b); else $('toolMenu').prepend(b);
  }
  narrow.addEventListener('change', placeTop);
  function setView(v) {
    const previousView = state.view;
    if (v === 'leaves') v = 'hospital'; // 연월차는 연월차 캘린더 안으로 합침
    if (state.revOnly && v !== 'revenue') v = 'revenue';
    if (v === 'settings' && ModeKit.view) v = 'clinic'; // 일반 유저에게는 설정이 없음
    if (v === 'inventory') v = 'stock'; // 재고조사표는 재고 관리 화면으로 합침
    state.view = v;
    if (previousView !== v) window.MemoHub?.close?.(); // 다른 메뉴로 가면 메모 창은 닫음(저장 후)
    if (!setView.popping && previousView !== v) history[history.state?.v ? 'pushState' : 'replaceState']({ v }, ''); // 마우스·브라우저 뒤로가기
    if (previousView !== v && matchMedia('(max-width:900px)').matches) {
      if (v === 'daily') setDailyPane('report');
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (v === 'daily') document.querySelector('.daily-panes [data-pane="shared"]').textContent = isDirector() ? '일정' : '공통 업무';
    const navV = v === 'daily' && isDirector() ? 'director' : v;
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === navV));
    $('menuBtn')?.classList.toggle('on', !['clinic', 'calendar', 'daily', 'director'].includes(navV)); // 서랍에만 있는 화면이면 메뉴 버튼 표시
    document.querySelectorAll('[data-dir]').forEach(b => b.classList.toggle('active', (b.dataset.dir === 'sheet') === (v === 'daily')));
    $('viewDaily').classList.toggle('hidden', v !== 'daily');
    $('viewCalendar').classList.toggle('hidden', v !== 'calendar');
    $('viewRevenue').classList.toggle('hidden', v !== 'revenue'); $('viewTrial').classList.toggle('hidden', v !== 'trial'); $('viewCalls').classList.toggle('hidden', v !== 'calls'); $('viewStock').classList.toggle('hidden', v !== 'stock'); $('viewOvertime').classList.toggle('hidden', v !== 'overtime'); $('viewOffsheet').classList.toggle('hidden', v !== 'offsheet');
    $('viewDirector').classList.toggle('hidden', v !== 'director');
    $('viewHome').classList.toggle('hidden', v !== 'home'); $('viewClinic').classList.toggle('hidden', v !== 'clinic'); if (v === 'clinic') renderClinic();
    $('viewTeam').classList.toggle('hidden', v !== 'team');
    $('viewSettings').classList.toggle('hidden', v !== 'settings'); $('viewMe').classList.toggle('hidden', v !== 'me'); if (v === 'me') renderMe();
    $('viewLeaves').classList.toggle('hidden', v !== 'leaves'); $('viewHospital').classList.toggle('hidden', v !== 'hospital'); $('viewNotice').classList.toggle('hidden', v !== 'notice');
    if (v === 'leaves') { const b = $('leavesHub'); b.innerHTML = ''; renderLeaves(b); } if (v === 'hospital') { renderHospital(); if (previousView !== v || !state.hospFeed || state.offDirty) { state.offDirty = false; loadHospitalLeaves(); } } if (v === 'notice') { renderNoticeHub(); loadNotices(); }
    if (v === 'settings') renderSettings();
    if (v === 'home') renderHome();
    if (v === 'team') { state.teamPage = state.teamPage || (isBoss() ? 'tags' : 'check'); renderTeam(); if (!isBoss() && can('team:check')) loadTeam(todayKst()).then(renderTeam); }
    document.querySelectorAll('[data-team]').forEach(b => b.classList.toggle('active', v === 'team' && b.dataset.team === state.teamPage));
    if (v === 'director') { renderDirector(); loadDirector(); }
    window.document.querySelector('.topbar').classList.toggle('hidden', v !== 'daily');
    placeTop();
    if (v === 'calendar') hub('ContentHub').then(h => h?.open());
    if (v === 'revenue') hub('RevenueHub').then(h => h?.open());
    if (v === 'trial') window.TrialHub.open();
    if (v === 'calls') hub('CallsHub').then(h => h?.open());
    if (v === 'stock') window.StockHub.open();
    if (v === 'overtime' || v === 'offsheet') hub('SheetHub').then(h => state.view === v && h?.open(v));
  }
  addEventListener('stockchange', () => { if (state.view === 'clinic') renderClinic(); }); // 재고 부족 수가 바뀌면 홈 카드도
  function render() { renderDatestrip(); renderShared(); renderReport(); renderTimeline(); loadDone(); $('btnCollapse').classList.toggle('on', state.collapse); $('btnCollapse').setAttribute('aria-pressed', state.collapse); $('btnDoneSort').classList.toggle('on', state.doneLast); $('btnDoneSort').setAttribute('aria-pressed', state.doneLast); }

  // 다시 그리는 동안 화면이 잠깐 짧아져도 보던 자리를 지킨다(버튼을 눌렀는데 위로 튀지 않게). 새 render 함수도 여기에 넣을 것
  { const k = window.keepScroll || (f => f);
    render = k(render); renderReport = k(renderReport); renderShared = k(renderShared); renderTimeline = k(renderTimeline); renderDone = k(renderDone);
    renderDirector = k(renderDirector); renderHome = k(renderHome); renderMe = k(renderMe); renderTeam = k(renderTeam); renderSettings = k(renderSettings);
    renderNoticeHub = k(renderNoticeHub); paintNotices = k(paintNotices); renderHospital = k(renderHospital); renderLeaves = k(renderLeaves); renderClinic = k(renderClinic); }

  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => {
    if (b.dataset.view === 'memo') return hub('MemoHub').then(h => h?.toggle()); // 메모는 지금 화면 위에 떠 있는 창
    if (b.classList.contains('active') && b.dataset.view !== 'clinic') {
      if (matchMedia('(max-width:900px)').matches) { window.scrollTo({ top: 0, behavior: 'instant' }); return; }
      return setView('clinic'); // PC에서는 기존 대메뉴 접기 유지
    }
    if (b.dataset.view === 'daily' && isDirector()) { leaveDirSheet(); return setView('daily'); } // 사람을 먼저 바꿔야 메뉴 표시가 맞는다
    const mineD = C.PEOPLE.find(p => p.name === state.dir.me && !p.director);
    if (b.dataset.view === 'daily' && mineD && state.person !== mineD.name) { state.person = mineD.name; state.rows = []; state.sel = null; setView('daily'); return load(); } // 일간보고서 = 내 보고서부터
    if (b.dataset.view === 'director') return openDirSheet(); // 숙제 목록 페이지는 숨김(코드는 보관)
    setView(b.dataset.view);
  });
  addEventListener('popstate', e => { const v = e.state?.v; if (!v || v === state.view) return; setView.popping = true; try { setView(v); } finally { setView.popping = false; } });
  $('brandHome').onclick = () => setView('clinic');
  $('navLogout').onclick = logout;
  $('brandHome').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setView('clinic'); } };
  document.querySelectorAll('[data-team]').forEach(b => b.onclick = () => { state.teamPage = b.dataset.team; setView('team'); });
  document.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => b.dataset.dir === 'sheet' ? openDirSheet() : setView('director'));
  function setDailyPane(pane) {
    const daily = document.querySelector('#viewDaily .daily');
    if (daily.dataset.dailyPane === pane) return;
    daily.dataset.dailyPane = pane;
    document.querySelectorAll('.daily-panes [data-pane]').forEach(button => {
      const on = button.dataset.pane === pane;
      button.classList.toggle('active', on);
      button.setAttribute('aria-pressed', String(on));
    });
  }
  document.querySelectorAll('.daily-panes [data-pane]').forEach(button => button.onclick = () => setDailyPane(button.dataset.pane));
  document.querySelectorAll('[data-content-view]').forEach(button => button.onclick = () => {
    setView('calendar'); hub('ContentHub').then(h => h?.select(button.dataset.contentView));
  });
  addEventListener('content-navigation', ({ detail }) => {
    document.querySelectorAll('[data-content-view]').forEach(button => {
      const selected = button.dataset.contentView === detail.view;
      button.classList.toggle('active', selected); button.setAttribute('aria-pressed', selected);
      button.disabled = button.dataset.contentView !== 'cal' && !detail.available;
    });
  });
  document.querySelectorAll('[data-icon]').forEach(n => { n.outerHTML = icon(n.dataset.icon, 18); });
  $('btnCarry').onclick = carryForward;
  $('btnKeys').onclick = () => openShortcuts();
  // 페이지 맨 아래에 있던 카드 배치 편집 · 본문 폭 조절을 ☰ 메뉴에서도 바로
  $('btnCardEdit').onclick = () => $('cardEdit').click();
  $('btnWidthEdit').onclick = () => { if ($('widthBox').hidden) $('widthEdit').click(); $('widthBox').scrollIntoView({ block: 'center', behavior: 'smooth' }); $('mainW').focus({ preventScroll: true }); };
  // 오른쪽 위 도구: 햄버거(☰)를 누르면 메뉴로 펼친다. 바깥 클릭·Esc·항목 선택으로 닫힘(정렬·접기 토글은 열린 채 유지)
  const tm = $('toolMenu'), tt = $('toolToggle');
  const toolClose = () => { tm.hidden = true; tt.setAttribute('aria-expanded', 'false'); };
  tt.onclick = e => { e.stopPropagation(); tm.hidden = !tm.hidden; tt.setAttribute('aria-expanded', String(!tm.hidden)); if (!tm.hidden) tm.querySelector('button')?.focus(); };
  tm.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !['btnDoneSort', 'btnCollapse'].includes(b.id)) toolClose(); });
  addEventListener('pointerdown', e => { if (!tm.hidden && !tm.contains(e.target) && !tt.contains(e.target)) toolClose(); });
  tm.addEventListener('keydown', e => { if (e.key === 'Escape') { toolClose(); tt.focus(); } });
  $('cardEdit').onclick = () => { state.cardEdit = !state.cardEdit; $('cardEdit').textContent = state.cardEdit ? '편집 완료' : '카드 배치 편집'; $('cardEdit').setAttribute('aria-pressed', state.cardEdit); renderReport(); if (state.cardEdit) $('report').scrollIntoView({ block: 'start' }); };
  // 본문 폭: 모니터마다 다르니 이 기기에만 저장 (기본 800px)
  // 일간보고서와 원장님 워크시트는 폭을 따로 기억한다
  const wKey = () => isDirector() ? 'mainWdir' : 'mainW';
  const setMainW = w => { document.documentElement.style.setProperty('--main-w', w + 'px'); $('mainW').value = w; $('mainWv').textContent = w + 'px'; try { localStorage[wKey()] = w; } catch {} };
  applyMainW = () => setMainW(+(() => { try { return localStorage[wKey()]; } catch { return 0; } })() || 800);
  applyMainW();
  $('widthEdit').onclick = () => { const box = $('widthBox'); box.hidden = !box.hidden; $('widthEdit').setAttribute('aria-pressed', !box.hidden); if (!box.hidden) $('mainW').focus(); };
  $('mainW').oninput = e => setMainW(+e.target.value);
  $('mainWreset').onclick = () => setMainW(800);
  $('btnDoneSort').onclick = () => { state.doneLast = !state.doneLast; localStorage.doneSort = state.doneLast ? 'bottom' : 'keep'; render(); };
  $('btnCollapse').onclick = () => { state.collapse = !state.collapse; localStorage.collapse = state.collapse ? '1' : '0'; state.expanded.clear(); render(); };
  $('btnPrint').onclick = () => { setView('daily'); print(); };
  $('btnReload').onclick = () => load();
  // A4 한 장 맞춤: 인쇄 폭(194mm)으로 잰 높이가 한 장(281mm)을 넘으면 그만큼 축소
  addEventListener('beforeprint', () => {
    if (state.view !== 'daily') setView('daily');
    document.documentElement.classList.add('printing');
    state.printAll = true; renderReport();
    // 마케팅 공통 업무도 같은 A4에: 진행 중 + 이날 완료한 것만 보고서 끝에 붙였다가 인쇄 후 제거
    const list = state.shared.filter(r => r.section === '공통업무' && (!isDone(r) || String(r.completed || r.date).slice(0, 10) === state.sel));
    if (list.length && !isDirector()) $('report').append(el(`<section class="sec print-shared"><h3>마케팅 공통 업무 <small class="sec-count">${list.filter(isDone).length}/${list.length}</small></h3><div class="task-list">${list.map(r => `<div class="row${isDone(r) ? ' done' : ''}"><span class="pst">${statusIcon(statusCode(r.status))}</span><div class="tx">${esc(r.text)}</div></div>`).join('')}</div></section>`));
    const mm = 96 / 25.4, h = $('report').scrollHeight;
    document.documentElement.style.setProperty('--print-zoom', Math.min(1, (279 * mm) / h).toFixed(3));
    document.documentElement.style.setProperty('--print-zoom2', Math.min(1, (279 * mm) / $('donePage').scrollHeight).toFixed(3));
  });
  addEventListener('afterprint', () => { document.documentElement.classList.remove('printing'); document.querySelectorAll('.print-shared').forEach(n => n.remove()); state.printAll = false; renderReport(); });
  /* ---------- 공통 캘린더 · 공통 업무 (아르스킨 공통 시트, 모든 사람 보고서 상단에 동일하게 표시) ---------- */
  const SHARED = '공통';
  const weekStart = d => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); };
  const sunStart = d => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() - x.getDay()); return iso(x); }; // 달력 칸: 일요일부터
  // 옛 배포(v1)는 who 를 무시하고 전성환 시트에 쓰므로, v2 확인 전에는 다른 사람·공통 데이터를 막는다
  let backendOk = null;
  const checkBackend = async () => backendOk ??= await api.get({ action: 'ping' }).then(j => j.v >= 2).catch(() => false);
  function weeklySharedCleanup() {
    if (isDirector() || readOnly() || weeklySharedCleanup.done === weekStart(todayKst())) return;
    const wk = weekStart(todayKst()), old = state.shared.filter(r => r.section === '공통업무' && isDone(r) && String(r.completed || r.date).slice(0, 10) < wk);
    weeklySharedCleanup.done = wk; if (!old.length) return;
    state.shared = state.shared.filter(r => !old.includes(r));
    api.post({ action: 'delete', ids: old.map(r => r.date + '|' + r.id), who: SHARED }).catch(() => {});
  }
  async function loadShared() {
    const anchor = state.sharedAnchor || state.sel, ws = weekStart(anchor);
    const monthEnd = iso(new Date(+anchor.slice(0, 4), +anchor.slice(5, 7), 0));
    const dir = isDirector(), owner = dir ? DIRECTOR_WHO : SHARED;
    const from = ['2026-10-01', shiftDate(ws, -1)].sort()[0], to = [shiftDate(weekStart(monthEnd), 6), shiftDate(ws, 6), todayKst()].sort().pop(); // 월간 보기 마지막 줄(다음 달 앞 며칠)까지
    const requested = anchor;

    const sk = `shared:${owner}:${from}:${to}`, sc = cacheGet(sk), t0 = Date.now(); state.sharedKey = sk;
    if (sc && !state.shared.length) { state.shared = sc.map(r => ({ ...r, _who: owner })); whenIdle('shared', renderShared); }
    try { const result = await api.get({ who: owner, from, to }); if (requested !== (state.sharedAnchor || state.sel) || dir !== isDirector()) return; const rows = result.rows.filter(r => !dir || r.section === '원장님일정'); cacheSet(sk, rows); state.shared = mergeFresh(rows.map(r => ({ ...r, _who: owner })), t0, state.shared); }
    catch (e) { if (e.message !== 'unauthorized') toast('공통 데이터 불러오기 실패: ' + e.message); return false; } // 코드 문제는 코드 입력 창이 따로 뜸
    if (!dir) weeklySharedCleanup(); // 지난주까지 끝낸 공통 변동 업무는 주 단위로 정리
    if (dir) api.get({ who: SHARED, from, to }).then(j => { if (!isDirector()) return; state.mktEvents = j.rows.filter(r => r.section === '일정').map(r => ({ ...r, _who: SHARED })); whenIdle('shared', renderShared); whenIdle('tl', refreshTL); }).catch(() => {}); // 원장님 캘린더에 공용 일정도 (다른 색)
    whenIdle('shared', renderShared); whenIdle('tl', refreshTL);
  }
  // 캘린더 일정 옮기기: 주간 칸은 0.8초 꾹 눌러 들기, 월간(quick)은 마우스로 바로 끌기(터치는 꾹 누르기). 짧게 누르면 편집
  function longPressMove(e, wrap, r, quick) {
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY, mouseNow = quick && e.pointerType === 'mouse'; let ghost = null, over = null, to = '';
    const lift = () => {
      wrap.dragged = true; navigator.vibrate?.(15); dragOn(true);
      ghost = wrap.cloneNode(true); ghost.classList.add('sc-drag-ghost'); if (!quick) ghost.className = 'sc-ev-wrap sc-drag-ghost'; wrap.classList.add('lifting');
      const b = wrap.getBoundingClientRect(); Object.assign(ghost.style, { position: 'fixed', width: b.width + 'px', left: b.left + 'px', top: b.top + 'px' }); document.body.append(ghost);
    };
    const cancel = () => { clearTimeout(timer); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    const timer = mouseNow ? 0 : setTimeout(lift, 800);
    const move = ev => {
      if (!ghost) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > (mouseNow ? 5 : 8)) { if (mouseNow) lift(); else return cancel(); } else return; } // 꾹 누르는 중 움직이면 취소(스크롤)
      ev.preventDefault();
      ghost.style.left = ev.clientX - 20 + 'px'; ghost.style.top = ev.clientY - 14 + 'px';
      ghost.hidden = true; const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.sc-day[data-date], [data-ck-date]'); ghost.hidden = false;
      to = hit ? hit.dataset.date || hit.dataset.ckDate : '';
      const day = to ? hit.closest('.sc-day') || document.querySelector(`.ck-day[data-ck-date="${to}"]`) : null;
      if (over !== day) { over?.classList.remove('drop-on'); over = day; over?.classList.add('drop-on'); }
    };
    const up = () => {
      cancel(); if (!ghost) return;
      ghost.remove(); wrap.classList.remove('lifting'); dragOn(false); over?.classList.remove('drop-on');
      const eat = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 0); // 끌고 놓은 뒤 클릭(편집·주간 이동) 막기
      setTimeout(() => { wrap.dragged = false; }, 0);
      moveEvent(r, to); renderShared(); renderTimeline();
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  // 일정 날짜 바꾸기. 고정(반복) 일정은 이번 회차만 옮기고 원래 날짜를 b:날짜로 남겨, 다음 회차는 원래 요일·날짜 그대로 만든다
  function moveEvent(r, to) {
    const from = r.date; if (!to || to === from) return;
    const patch = { date: to }, rule = ruleOf(r);
    if (rule) { const base = baseOf(r) || from, toks = String(r.order || '').split(' ').filter(t => t && t !== '-' && !t.startsWith('b:')); if (to !== base) toks.push('b:' + base); patch.order = toks.join(' ') || '-'; }
    if (from.slice(0, 7) !== to.slice(0, 7)) removeIds([from + '|' + r.id], r._who); // 월 탭이 바뀌면 옛 탭에서 지우고 새 탭에 저장
    updateRow(r, patch); toast(`${to.slice(5).replace('-', '/')}로 옮겼습니다${rule ? ' · 이번 회차만 (다음 고정 일정은 그대로)' : ''}`);
  }
  // 달 고르기 팝업: 연도 ‹ › + 12개월
  function openMonthPicker(anchorEl, anchor, go) {
    document.querySelector('.month-pop')?.remove();
    let y = +anchor.slice(0, 4);
    const pop = el('<div class="month-pop range-pop" role="dialog" aria-label="달 고르기"></div>'); document.body.append(pop);
    const close = () => { pop.remove(); removeEventListener('pointerdown', out, true); }, out = e => { if (!pop.contains(e.target) && e.target !== anchorEl) close(); };
    addEventListener('pointerdown', out, true);
    const paint = () => { pop.innerHTML = `<div class="rp-head"><button type="button" data-y="-1" aria-label="이전 해">‹</button><b>${y}년</b><button type="button" data-y="1" aria-label="다음 해">›</button></div><div class="mp-grid">${Array.from({ length: 12 }, (_, i) => `<button type="button" data-mo="${i + 1}" class="${y === +anchor.slice(0, 4) && i + 1 === +anchor.slice(5, 7) ? 'edge' : ''}">${i + 1}월</button>`).join('')}</div>`; };
    pop.onclick = e => { const yb = e.target.closest('[data-y]'); if (yb) { y += +yb.dataset.y; return paint(); } const m = e.target.closest('[data-mo]'); if (m) { close(); go(`${y}-${String(m.dataset.mo).padStart(2, '0')}-01`); } };
    paint(); placePop(pop, anchorEl); pop.querySelector('.edge, [data-mo]')?.focus();
  }
  // 연월차: 공통 시트 leaves 탭
  const LEAVE_KINDS = ['연차', '오전 반차', '오후 반차', '오프'];
  let offT = 0; addEventListener('offchange', () => { state.offDirty = true; clearTimeout(offT); offT = setTimeout(loadLeaves, 600); }); // 사람별 카드·월별 표(state.leaves)도 같이. 여러 칸을 이어 고치면 한 번만
  async function loadLeaves() { const seq = state.lvSeq = (state.lvSeq || 0) + 1; try { const j = await api.get({ action: 'leaves' }); if (seq !== state.lvSeq) return; state.leaves = j.leaves || []; normalizeLeaves(); renderShared(); if (state.view === 'team') renderTeam(); if (state.view === 'hospital') renderHospital(); } catch {} }
  const canRegisterLeave = () => !!state.dir.me && canEdit('hospital') && !state.revOnly && (state.hospFeed ? state.hospFeed.selfRegistration === true : state.selfLeave === true);
  const canCancelLeave = l => !!l?.id && canRegisterLeave() && (state.hospFeed?.leaves.some(x => x.id === l.id) || (!state.hospFeed && l.who === state.dir.me));
  const leaveTargets = () => state.hospFeed?.registerTargets || [];
  async function loadHospitalLeaves(propagate = false) {
    if (!state.dir.me || !can('hospital') || state.revOnly) return;
    const seq = state.hospSeq = (state.hospSeq || 0) + 1;
    state.hospError = false; state.hospPending = true;
    if (state.view === 'hospital') renderHospital();
    try {
      const j = ModeKit.leaveFeed(await api.get({ action: 'hospitalLeaves' }, 60000), state.dir.me, lvWho);
      if (!Array.isArray(j.leaves) || typeof j.selfRegistration !== 'boolean' || !Array.isArray(j.registerTargets)) throw new Error('연월차 서버 응답을 확인하지 못했어요');
      if (seq !== state.hospSeq) return;
      if (j.approver) paintLeaveBadge((j.requests || []).filter(q => q.state === '대기').length); // 승인·반려하면 바로 줄어든다
      const rows = j.leaves.map(l => ({ ...l, who: lvWho(l.who) }));
      const own = new Set(rows.filter(l => !l.src).map(l => l.who + '|' + l.date));
      state.hospFeed = { ...j, leaves: rows.filter(l => !l.src || !own.has(l.who + '|' + l.date)) };
    } catch (err) {
      if (seq === state.hospSeq) state.hospError = true;
      if (propagate) throw err;
    } finally {
      if (seq === state.hospSeq) {
        state.hospPending = false;
        if (state.view === 'hospital') renderHospital();
      }
    }
  }
  const offNote = () => !can('offsheet') ? toast('오프표에서 온 연차예요') : ask('오프표와 연월차 캘린더는 서로 연동돼요. 여기서 취소하면 오프표 칸도 지워지고, 오프표에 적으면 여기 보여요.', { title: '오프표에서 온 연차', ok: '오프표 열기' }).then(ok => ok && setView('offsheet'));
  async function leaveEdit(body) { const bz = toast.busy(body.action === 'leaveAdd' ? '등록하는 중…' : '취소하는 중…'); try { const j = await api.post(body.action === 'leaveAdd' ? { ...body, who: body.who } : body); state.leaves = j.leaves || []; normalizeLeaves(); bz.done(j.requested ? `${body.kind} 신청했어요 · 차가영 실장님이 승인하면 반영돼요` : (body.action === 'leaveAdd' ? `${body.kind} 등록했어요` : '취소했어요') + (j.note ? ` · ${j.note}` : ' · 오프표에도 반영')); window.dispatchEvent(new Event('leavechange')); if (state.view === 'hospital') loadHospitalLeaves(); else state.offDirty = true; } catch (e) { bz.fail(e.message); } renderShared(); if (state.view === 'team') renderTeam(); if (state.view === 'hospital') renderHospital(); }
  // 연반차 신청 처리: 승인·반려(차가영 실장님), 신청 취소(본인)
  async function leaveReqSend(body) {
    const bz = toast.busy('처리하는 중…');
    try { const j = await api.post(body); state.leaves = j.leaves || []; normalizeLeaves(); bz.done(body.action === 'leaveWithdraw' ? '신청을 취소했어요' : body.ok ? `승인했어요 · ${j.note || '캘린더와 오프표에 반영'}` : '반려했어요 · 신청자에게 알렸어요'); window.dispatchEvent(new Event('leavechange')); }
    catch (e) { bz.fail(e.message); }
    renderShared(); loadHospitalLeaves();
  }
  // 주간↔월간: 높이를 이전 값에서 새 값으로 부드럽게 (모션 줄이기면 즉시)
  function switchCalMode(mode) {
    const cal = $('sharedcal'), h0 = cal.offsetHeight;
    state.sharedMode = mode; try { localStorage.sharedMode = mode; } catch {}
    renderShared(); loadShared();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const h1 = cal.offsetHeight;
    cal.animate([{ height: h0 + 'px', overflow: 'hidden' }, { height: h1 + 'px', overflow: 'hidden' }], { duration: 320, easing: 'cubic-bezier(.2,0,0,1)' });
  }
  const evMin = r => { const m = r.start ? toMin(r.start) : NaN; return isFinite(m) ? m : 1e9; }; // 시간순, 시간 없는 일정은 맨 아래
  // 전체 = 마케팅 공용 일정만, 사람 이름 = 공용 + 그 사람 일정
  function renderShared() {
    const cal = $('sharedcal'), tasks = $('sharedtasks');
    if (!cal) return;
    if (backendOk === false) { cal.innerHTML = '<div class="sc-head"><b>공통 캘린더</b><small>Apps Script를 새 버전으로 재배포하면 켜집니다</small></div>'; tasks.hidden = true; return; }
    const dir = isDirector(), N = dir ? 7 : 5, EV = dir ? '원장님일정' : '일정', OWNER = dir ? DIRECTOR_WHO : SHARED; // 원장님: 월~일, 자기 시트의 일정
    tasks.hidden = dir;
    const anchor = state.sharedAnchor || state.sel, cs = isDirector() ? sunStart : weekStart, ws = cs(anchor), today = todayKst(); // 원장님(7일): 일~토, 마케팅(평일): 월~금
    const monthly = state.sharedMode === 'month', month = anchor.slice(0, 7);
    const collapsed = state.sharedCollapsed ?? (!dir && innerWidth > 900); // 처음: PC 마케터는 접어서 보고서가 첫 화면에
    cal.classList.toggle('sc-collapsed', collapsed);
    cal.classList.toggle('sc-month-view', monthly);
    cal.innerHTML = `<div class="sc-header"><div><b>${dir ? '원장님 캘린더' : '마케팅 공용 캘린더'}</b><small>${monthly ? month.replace('-', '년 ') + '월' : ws.slice(5).replace('-', '.') + ' ~ ' + shiftDate(ws, N - 1).slice(5).replace('-', '.')} · ${dir ? '일~토' : '월~금'}</small></div><div class="sc-hd-r">${dir ? '' : `<button type="button" class="sc-alarm${calMuteAll() ? ' off' : ''}" aria-pressed="${!calMuteAll()}" title="마케팅 캘린더 일정 알림(아침 요약·30분 전) 전체 켜기/끄기 · 나에게만 적용">${BELL(calMuteAll(), 14)}알림 ${calMuteAll() ? '꺼짐' : '켜짐'}</button>`}<div class="sc-mode" role="group" aria-label="캘린더 보기"><button data-mode="week" aria-pressed="${!monthly}">주간</button><button data-mode="month" aria-pressed="${monthly}">월간</button></div></div></div>`;
    cal.querySelector('.sc-alarm')?.addEventListener('click', () => { const off = !calMuteAll(); try { localStorage[muteKey('calMuteAll')] = off ? '1' : '0'; } catch {} toast(off ? '마케팅 캘린더 일정 알림을 모두 껐어요 (나에게만)' : '마케팅 캘린더 일정 알림을 켰어요'); renderShared(); });
    const who = el(`<div class="sc-who" role="group" aria-label="담당자 필터">${['', ...C.PEOPLE.filter(p => !p.director).map(p => p.name)].map(n => `<button type="button" data-who="${esc(n)}" aria-pressed="${state.calWho === n}">${n ? esc(disp(n)) : '전체'}</button>`).join('')}</div>`);
    who.onclick = e => { const b = e.target.closest('[data-who]'); if (!b) return; state.calWho = b.dataset.who; try { localStorage.calWho = state.calWho; } catch {} renderShared(); };
    if (!dir) cal.querySelector('.sc-header').after(who);
    cal.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => switchCalMode(b.dataset.mode));
    const body = el('<div class="sc-body" id="sharedCalendarBody"></div>');
    // ‹ [2026년 11월] › 오늘 — 가운데 버튼을 누르면 달 고르기
    const nav = el(`<div class="sc-navigation"><span class="sc-nav-mid"><button type="button" class="sc-prev" aria-label="이전 ${monthly ? '달' : '주'}">‹</button><button type="button" class="sc-month-btn" aria-haspopup="dialog" aria-label="달 고르기">${+anchor.slice(0, 4)}년 ${+anchor.slice(5, 7)}월${monthly ? '' : ` <small>${ws.slice(5).replace('-', '.')}~${shiftDate(ws, N - 1).slice(5).replace('-', '.')}</small>`} <span aria-hidden="true">▾</span></button><button type="button" class="sc-next" aria-label="다음 ${monthly ? '달' : '주'}">›</button><button type="button" class="sc-today">오늘</button></span>${dir || !canRegisterLeave() ? '' : `<button type="button" class="sc-leave-toggle" aria-expanded="${!!state.leaveOpen || !!state.leaveMode}">휴가 신청</button><span class="sc-leave-btns" role="group" aria-label="휴가 신청"${state.leaveOpen || state.leaveMode ? '' : ' hidden'}>${LEAVE_KINDS.map(k => `<button type="button" data-leave="${k}" aria-pressed="${state.leaveMode === k}">${k}</button>`).join('')}</span>`}</div>`);
    const go = a => { state.sharedAnchor = a; renderShared(); loadShared(); };
    nav.querySelector('.sc-prev').onclick = () => go(monthly ? iso(new Date(+anchor.slice(0, 4), +anchor.slice(5, 7) - 2, 1)) : shiftDate(ws, -7));
    nav.querySelector('.sc-next').onclick = () => go(monthly ? iso(new Date(+anchor.slice(0, 4), +anchor.slice(5, 7), 1)) : shiftDate(ws, 7));
    nav.querySelector('.sc-today').onclick = () => go(today);
    nav.querySelector('.sc-leave-toggle')?.addEventListener('click', () => { state.leaveOpen = !state.leaveOpen; if (!state.leaveOpen) state.leaveMode = null; renderShared(); });
    nav.querySelector('.sc-month-btn').onclick = e => openMonthPicker(e.currentTarget, anchor, go);
    nav.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => { state.leaveMode = state.leaveMode === b.dataset.leave ? '' : b.dataset.leave; renderShared(); if (state.leaveMode) toast(`${state.leaveMode}: 캘린더에서 날짜를 누르세요 (다시 누르면 취소)`); });
    body.append(nav);
    const grid = el(`<div class="sc-week${monthly ? ' sc-month' : ''}${dir ? ' sc-7' : ''}" role="group" aria-label="${monthly ? '월간' : '주간'} 평일 일정"></div>`);
    const dates = [];
    if (monthly) {
      const first = month + '-01', end = iso(new Date(+anchor.slice(0, 4), +anchor.slice(5, 7), 0));
      const lastWeek = cs(end);
      for (let w = cs(first); w <= lastWeek; w = shiftDate(w, 7)) for (let i = 0; i < N; i++) dates.push(shiftDate(w, i));
    } else for (let i = 0; i < N; i++) dates.push(shiftDate(ws, i));
    const trialEv = !dir && can('trial') && window.TrialEvents ? (window.TrialEvents.get().catch(() => {}), window.TrialEvents.list || []) : null; // 체험단 방문(10분 캐시)
    if (trialEv && !renderShared.trialSub) { renderShared.trialSub = true; window.TrialEvents.subs.add(() => whenIdle('shared', renderShared)); }
    const evsOf = d => [...state.shared.filter(r => r.section === EV && r.date === d && (dir || !r.col || r.col === '공용' || r.col === state.calWho)), ...(dir ? (state.mktEvents || []).filter(r => r.date === d) : [])].sort((a, b) => evMin(a) - evMin(b) || (a.text || '').localeCompare(b.text || '', 'ko'));
    if (monthly) { // 월간: 공통 캘린더 모듈(칸 안에 ● 일정 글자). 날짜를 누르면 그 주 주간 보기(체크·끌어 옮기기), 휴가 등록 중이면 그날 등록
      const pool = [], put = (o, it) => (pool.push(o), { id: pool.length - 1, ...it });
      const items = d => [
        ...(dir ? [] : state.leaves.filter(l => l.date === d && marketers().some(p => p.name === l.who)).map(l => put({ l }, { text: `${disp(l.who)} ${l.kind.replace(' 반차', '반차')}`, color: '#e8590c', half: /반차/.test(l.kind) }))),
        ...(trialEv || []).filter(e => e.date === d).sort((a, b) => (a.time || '').localeCompare(b.time || '')).map(e => put({ t: e }, { text: e.name, time: e.time, color: TL_COLORS.purple[1], title: `체험단) ${e.agency || ''} ${e.name}${e.proc ? ' · ' + e.proc : ''}` })),
        ...evsOf(d).map(r => put({ r }, { text: r.text, time: r.start, color: (TL_COLORS[evColor(r)] || TL_COLORS.blue)[1], done: isDone(r), cls: isExt(r) ? 'ext' : '', title: `${r.start || ''}${r.end ? '~' + r.end : ''} ${r.text}${r.col ? ' · ' + disp(r.col) : ''}` }))];
      const host = el(`<div class="sc-ck${state.leaveMode && !dir && canRegisterLeave() ? ' leave-pick' : ''}">${CalKit.grid({ month, sel: state.sel, holidays: state.holidays || {}, items, label: `${+month.slice(5)}월 일정` })}</div>`);
      const toWeek = d => { state.sharedAnchor = d; switchCalMode('week'); };
      CalKit.bind(host, {
        onItem: (id, b) => { const o = pool[+id]; if (o.r) return openEditor(o.r, b); if (o.t) { closeEditor(); return window.TrialEditor(o.t, null, b); } const l = o.l; if (!canCancelLeave(l)) return; ask(`${disp(l.who)} · ${l.date.slice(5).replace('-', '/')} ${l.kind}`, { title: '연월차를 취소할까요?', ok: '취소하기', danger: true }).then(ok => ok && leaveEdit({ action: 'leaveDelete', id: l.id })); },
        onDay: d => { if (state.leaveMode && !dir && canRegisterLeave()) { leaveEdit({ action: 'leaveAdd', date: d, kind: state.leaveMode }); state.leaveMode = ''; return; } toWeek(d); },
      });
      host.addEventListener('pointerdown', e => { const it = e.target.closest('[data-ck-id]'), o = it && pool[+it.dataset.ckId]; if (o?.r) longPressMove(e, it, o.r, true); }); // 월간: 일정을 끌어 다른 날짜로
      body.append(host);
    }
    if (!monthly) dates.forEach(d => {
      const dt = new Date(d + 'T00:00:00'), outside = monthly && !d.startsWith(month);
      const col = el(`<div class="sc-day${d === today ? ' today' : ''}${d === state.sel ? ' sel' : ''}${outside ? ' sc-outside' : ''}" data-date="${d}"><button type="button" class="sc-date" aria-label="${d} 보고서 보기"><span>${WD[dt.getDay()]}</span><b>${dt.getDate()}</b>${state.holidays[d] ? `<em class="sc-hol">${esc(state.holidays[d].name)}</em>` : ''}</button></div>`);
      if (!dir) state.leaves.filter(l => l.date === d && marketers().some(p => p.name === l.who)).forEach(l => {
        const chip = el(`<button type="button" class="sc-leave k-${LEAVE_KINDS.indexOf(l.kind)}" title="${esc(disp(l.who))} ${esc(l.kind)}${l.memo ? ' · ' + esc(l.memo) : ''} ${canCancelLeave(l) ? '(누르면 취소)' : ''}">${esc(disp(l.who))} ${esc(l.kind.replace(' 반차', '반차'))}</button>`);
        chip.onclick = e => { e.stopPropagation(); if (!canCancelLeave(l)) return; ask(`${disp(l.who)} · ${d.slice(5).replace('-', '/')} ${l.kind}`, { title: '연월차를 취소할까요?', ok: '취소하기', danger: true }).then(ok => ok && leaveEdit({ action: 'leaveDelete', id: l.id })); };
        col.append(chip);
      });
      if (trialEv) trialEv.filter(e => e.date === d).sort((a, b) => (a.time || '').localeCompare(b.time || '')).forEach(e => { // 체험단 방문: 대행사 시트가 원본, 누르면 그 칸을 바로 수정
        const t = `체험단) ${e.agency ? e.agency + ' ' : ''}${e.name}`, [bg, fg] = TL_COLORS.purple; // 일반 일정과 같은 모양·제목 규칙
        const wrap = el(`<div class="sc-ev-wrap sc-trial-ev"><span class="sc-ev-sp" aria-hidden="true"></span><button type="button" class="sc-ev" style="background:${bg};color:${fg}" title="${esc(t)}${e.proc ? ' · ' + esc(e.proc) : ''} (누르면 수정)"><small>${esc(e.time || '시간 미정')}</small><span>${esc(t)}</span></button></div>`);
        wrap.querySelector('.sc-ev').onclick = ev => { ev.stopPropagation(); closeEditor(); window.TrialEditor(e, null, ev.currentTarget); }; col.append(wrap);
      });
      if (state.leaveMode && !dir && canRegisterLeave()) { col.classList.add('leave-pick'); col.onclick = e => { if (e.target.closest('.sc-leave')) return; leaveEdit({ action: 'leaveAdd', date: d, kind: state.leaveMode }); state.leaveMode = ''; }; }
      col.querySelector('.sc-date').onclick = () => { // 캘린더 → 그날 보고서
        if (d > todayKst()) return toast('아직 오지 않은 날짜예요');
        if (!state.dates.includes(d)) { goDay(d); return $('report').scrollIntoView({ behavior: 'smooth', block: 'start' }); } // 지난 날짜: 그날까지 근무일 5일로 열기
        state.sel = d; render(); $('report').scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      if (state.holidays[d] || dt.getDay() === 0) col.classList.add('holiday'); if (dt.getDay() === 6) col.classList.add('sat');
      { // 월간 보기의 앞뒤 달 날짜도 일정 표시
        evsOf(d).forEach(r => {
          const wrap = el(`<div class="sc-ev-wrap${isDone(r) ? ' done' : ''}${isExt(r) ? ' ext' : ''}"><input type="checkbox" aria-label="${esc(r.text)} 완료"${isDone(r) ? ' checked' : ''}><button class="sc-ev"><small>${esc(r.start || '시간 미정')}${r.end ? '–' + esc(r.end) : ''}${isExt(r) ? '<em class="ext-badge">외부</em>' : ''}${isInt(r) ? '<em class="int-badge">내부</em>' : ''}</small>${ruleOf(r) ? '<b class="rep" title="반복 일정" aria-label="반복 일정">↻</b>' : ''}${!dir && calMuted().has(String(r.id)) ? `<b class="mute" title="이 일정 알림 꺼짐 (나에게만)" aria-label="알림 꺼짐">${BELL(true, 10)}</b>` : ''}<span>${esc(r.text)}</span></button></div>`);
          const ev = wrap.querySelector('.sc-ev'), ec = TL_COLORS[evColor(r)];
          if (dir && r._who === SHARED) wrap.classList.add('from-mkt'); if (ec) { Object.assign(ev.style, { background: ec[0], color: ec[1] }); ev.style.setProperty('--c', ec[1]); }
          ev.title = `${r.start || ''}${r.end ? '~' + r.end : ''} ${r.text}${r.col ? ' · ' + disp(r.col) : ''}`;
          ev.onclick = () => { if (!wrap.dragged) openEditor(r, ev); };
          ev.onpointerdown = e => longPressMove(e, wrap, r);
          wrap.querySelector('input').onchange = e => { if (e.target.checked) confetti(e.target); updateRow(r, { status: e.target.checked ? 'done' : '' }); spawnNext(r); renderShared(); renderTimeline(); };
          col.append(wrap);
        });
        const add = el(`<button class="sc-add" title="${d} 일정 추가" aria-label="${d} 일정 추가">+</button>`);
        add.onclick = () => openEditor({ date: d, section: EV, col: dir ? '' : state.calWho || '공용', ...nearSlot(), text: '', _who: OWNER }, add, true);
        col.append(add);
      }
      grid.append(col);
    });
    if (!renderShared.mq) { renderShared.mq = matchMedia('(max-width:600px)'); renderShared.mq.addEventListener('change', () => whenIdle('shared', renderShared)); }
    if (!monthly && CalKit.narrow()) { // 모바일 주간: 위 날짜 띠(점) + 아래 날짜별 목록(같은 칸 요소를 목록 모양으로 → 체크·끌어 옮기기·추가 그대로)
      grid.classList.add('sc-agenda'); grid.querySelectorAll('.sc-add').forEach(b => { b.textContent = '+ 추가'; });
      const dots = d => [...(dir ? [] : state.leaves.filter(l => l.date === d && marketers().some(p => p.name === l.who)).map(() => '#e8590c')), ...(trialEv || []).filter(e => e.date === d).map(() => TL_COLORS.purple[1]), ...evsOf(d).map(r => (TL_COLORS[evColor(r)] || TL_COLORS.blue)[1])];
      const strip = el(CalKit.strip({ start: ws, n: N, sel: dates.includes(state.sel) ? state.sel : dates.includes(today) ? today : '', holidays: state.holidays || {}, dots }));
      CalKit.bindStrip(strip, { onPick: d => grid.querySelector(`.sc-day[data-date="${d}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), onSwipe: n => (n > 0 ? nav.querySelector('.sc-next') : nav.querySelector('.sc-prev')).click() });
      body.append(strip);
    }
    if (!monthly) body.append(grid);
    const notes = state.shared.filter(r => r.section === '일정메모' && (monthly ? r.date.startsWith(month) : r.date >= ws && r.date <= shiftDate(ws, N - 1)));
    if (notes.length) { const box = el('<div class="sc-notes"><h4>날짜 확인이 필요한 회의 일정</h4></div>'); notes.forEach(r => box.append(itemRow(r, { noStatus: true }))); body.append(box); }
    const grip = el(`<button type="button" class="sc-grip" aria-label="${monthly ? '주간으로 접기' : '월간으로 펼치기'}" title="끌거나 눌러서 주간·월간 전환"><span></span></button>`);
    grip.onpointerdown = e => {
      const y0 = e.clientY; let moved = false; grip.setPointerCapture(e.pointerId);
      grip.onpointermove = ev => { const dy = ev.clientY - y0; if (Math.abs(dy) > 8) moved = true; cal.style.setProperty('--pull', Math.max(-60, Math.min(60, dy)) + 'px'); };
      grip.onpointerup = ev => {
        grip.onpointermove = grip.onpointerup = null; cal.style.removeProperty('--pull');
        const dy = ev.clientY - y0, want = !moved ? (monthly ? 'week' : 'month') : dy > 40 ? 'month' : dy < -40 ? 'week' : state.sharedMode;
        if (want !== state.sharedMode) switchCalMode(want);
      };
    };
    const toggle = el(`<button class="sc-toggle" aria-controls="sharedCalendarBody" aria-expanded="${!collapsed}"><span class="sc-handle" aria-hidden="true"></span><span>${collapsed ? '일정 펼치기 ⌄' : '일정 접기 ⌃'}</span></button>`);
    toggle.onclick = () => { state.sharedCollapsed = !collapsed; localStorage.sharedCollapsed = collapsed ? '1' : '0'; renderShared(); };
    cal.append(body, grip, toggle);
    const open = state.sharedTasksOpen;
    tasks.innerHTML = `<h3><button type="button" class="sec-toggle" aria-expanded="${open}">공통 업무 <small class="sec-count"></small><span class="chev" aria-hidden="true">${open ? '접기' : '펼치기'}</span></button></h3>`;
    tasks.querySelector('.sec-toggle').onclick = () => { state.sharedTasksOpen = !open; try { localStorage.sharedTasksOpen = open ? '0' : '1'; } catch {} renderShared(); };
    tasks.classList.toggle('folded', !open);
    // 탭: 변동 업무(공통업무) / 반복 업무(공통반복 — 끝내도 다음 날 다시 '시작 전'으로)
    const DONE_TAB = state.sharedTab === '완료', SEC = state.sharedTab === '반복' ? '공통반복' : '공통업무'; // 완료 탭: 변동·반복에서 끝낸 업무를 모아 봄
    const tabs = el(`<div class="seg shared-tabs" role="tablist">${[['변동', '공통업무', '변동 업무'], ['반복', '공통반복', '반복 업무'], ['완료', '', '완료']].map(([k, sec, l]) => `<button type="button" role="tab" data-st="${k}" aria-selected="${(state.sharedTab || '변동') === k}" class="${(state.sharedTab || '변동') === k ? 'active' : ''}">${l}</button>`).join('')}</div>`);
    tabs.onclick = e => { const b = e.target.closest('[data-st]'); if (!b) return; state.sharedTab = b.dataset.st; state.sharedCat = ''; try { localStorage.sharedTab = state.sharedTab; } catch {} renderShared(); };
    tasks.append(tabs);
    // 일일보고에 반복 기록된 업무는 가장 최근 상태를 표시하고 원본 이력은 시트에 보존한다.
    const latest = new Map();
    // 장식용 앞 기호와 공백만 무시한다. 내용이 다른 업무는 각각 유지한다.
    const taskKey = text => text.normalize('NFKC').replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s+/g, '').toLocaleLowerCase('ko');
    state.shared.filter(r => (DONE_TAB ? ['공통업무', '공통반복'].includes(r.section) : r.section === SEC) && r.date <= state.sel && taskKey(r.text))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.updated || '').localeCompare(b.updated || '') || a.id.localeCompare(b.id))
      .forEach(r => latest.set(taskKey(r.text), r));
    // 주간 정리: 지난주까지 끝낸 반복 업무는 이번 주에 '진행 중'으로 다시 배치(누르기 전엔 저장 안 함), 이번 주에 끝낸 건 완료로 유지
    const wk = weekStart(state.sel), doneBefore = r => isDone(r) && String(r.completed || r.date).slice(0, 10) < wk;
    if (SEC === '공통반복' && !DONE_TAB) latest.forEach((r, k) => {
      if (doneBefore(r)) { const v = { ...r, id: newId(state.sel), date: state.sel, status: 'doing', completed: '', origin: r.origin || r.id }; state.shared.push(v); latest.set(k, v); }
    });
    if (DONE_TAB) latest.forEach((r, k) => { if (doneBefore(r)) latest.delete(k); }); // 완료 탭은 이번 주에 끝낸 것만
    const list = el('<div class="shared-task-grid" role="group" aria-label="공통 업무 목록"></div>');
    const latestRows = [...latest.values()], lateS = r => state.doneLast && isDone(r) && !sortHold.has(r.id);
    const catOf = r => r.text.match(CAT_RE)?.[1] || '';
    const cats = [...new Set(latestRows.map(catOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
    // 카테고리 정렬·필터: '전체'는 카테고리 이름순으로 묶어 보여주고, 칩을 누르면 그 카테고리만
    const bar = el(`<div class="cat-bar" role="group" aria-label="카테고리 필터">${['', ...cats].map(c => `<button type="button" data-cat="${esc(c)}" aria-pressed="${state.sharedCat === c}">${c ? esc(c) : '전체'}</button>`).join('')}</div>`);
    bar.onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; state.sharedCat = b.dataset.cat; renderShared(); };
    if (cats.length) tasks.append(bar);
    const shown = latestRows.filter(r => (DONE_TAB ? isDone(r) : !isDone(r) || sortHold.has(r.id)) && (!state.sharedCat || catOf(r) === state.sharedCat)).sort((a, b) => (catOf(a) || '\uffff').localeCompare(catOf(b) || '\uffff', 'ko')); // 분류 없는 업무는 뒤로
    // '완료 업무 접기'도 공통 업무에 적용: 완료한 줄은 숨기고 '완료 N건 보기'
    const fold = state.collapse && !DONE_TAB && !state.expanded.has('shared:' + SEC); let hiddenN = 0; // 완료 탭은 항상 펼쳐서
    (state.doneLast ? rankSort(shown) : shown).forEach(r => { const n = itemRow(r); if (fold && isDone(r) && !sortHold.has(r.id)) { n.classList.add('collapsed'); hiddenN++; } list.append(n); });
    if (hiddenN) { const m = el(`<button class="more shared-more">… 완료 ${hiddenN}건 보기</button>`); m.onclick = () => { state.expanded.add('shared:' + SEC); renderShared(); }; list.append(m); }
    else if (state.collapse && state.expanded.has('shared:' + SEC) && shown.some(isDone)) { const m = el('<button class="more shared-more">▲ 완료 접기</button>'); m.onclick = () => { state.expanded.delete('shared:' + SEC); renderShared(); }; list.append(m); }
    tasks.querySelector('.sec-count').textContent = DONE_TAB ? `${shown.length}건 완료` : `${[...latest.values()].filter(r => !isDone(r)).length}건 진행`;
    if (!shown.length) list.append(el(`<p class="muted shared-empty">${DONE_TAB ? '완료한 공통 업무가 없습니다.' : '진행할 업무가 없습니다.'}</p>`));
    tasks.append(list);
    // 등록할 때 카테고리를 고르거나 새로 입력 → '분류) 내용' 형식으로 저장
    const form = el(`<form class="cat-add"><input class="cat-in" list="catList" placeholder="분류(선택)" aria-label="카테고리 (선택)" value="${esc(state.sharedCat)}" maxlength="12"><datalist id="catList">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist><input class="txt-in" placeholder="공통 업무 내용" aria-label="공통 업무 내용" enterkeyhint="done"><button class="shared-add-submit" type="submit">추가</button></form>`);
    form.onsubmit = e => {
      e.preventDefault(); const [ci, ti] = form.querySelectorAll('input'); const t = ti.value.trim(); if (!t) return;
      const c = ci.value.trim().replace(/[)\s]/g, '');
      addRow({ date: today, section: SEC, col: state.person, text: c ? `${c}) ${t}` : t, status: 'todo', _who: SHARED }); render();
      document.querySelector('.cat-add .txt-in')?.focus();
    };
    form.querySelector('.txt-in').onkeydown = e => { if (e.isComposing) e.stopPropagation(); if (e.key === 'Escape') e.target.value = ''; };
    if (!DONE_TAB) tasks.append(form);
  }
  poll(() => document.hidden || loadShared(), 60000); // 다른 팀원 변경분 반영
  addEventListener('focus', () => loadShared());
  // 실시간 반영(rt-kit.js): 다른 사람·다른 창이 저장하면 바뀐 영역만 곧바로 다시 불러온다. 숨긴 탭은 다시 볼 때 한 번에
  const rtQ = new Set(); let rtT = 0;
  const rtFlush = () => { if (document.hidden) return; const q = [...rtQ]; rtQ.clear();
    if (q.includes('rows')) load(); else if (q.includes('shared')) loadShared();
    if (q.includes('dir')) loadDirector(); if (q.includes('leave')) { loadLeaves(); if (state.view === 'hospital') loadHospitalLeaves(); } if (q.includes('notice')) loadNotices(); if (q.includes('tags')) loadTags(); loadNotifs(); };
  window.rtOn?.(p => { const a = p.a || ''; if (a === 'callsNew') return loadNotifs(); // 신규 DB: 창을 내려 둬도 바로 PC 알림
    rtQ.add(/^director/.test(a) ? 'dir' : /^(leave|offboard|holiday|xsheet:offsheet)/.test(a) ? 'leave' : a === 'notice' ? 'notice' : /^(tag|cards)/.test(a) ? 'tags' : (a === 'upsert' || a === 'delete') && p.w === state.person ? 'rows' : 'shared');
    clearTimeout(rtT); rtT = setTimeout(rtFlush, 600); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && rtQ.size) rtFlush(); });

  // 창을 켜 둔 채 날짜가 바뀌면 오늘 보고서로 넘긴다. 그대로 두면 아침에 쓴 업무가 전날 보고서에 저장돼 새로고침 뒤 사라진 것처럼 보인다.
  // 저장 중·글 쓰는 중·오프라인이면 다음 확인 때 넘긴다. 일부러 지난 날짜를 보고 있으면 그 화면은 그대로 둔다
  function dayRoll() {
    const today = todayKst(), was = dayRoll.now, a = document.activeElement;
    if (today === was || document.hidden || !navigator.onLine || !state.holidays || saveState.busy || (isTyping() && !(a.closest('.add') && !a.value))) return;
    dayRoll.now = today; if (state.sharedAnchor === was) state.sharedAnchor = null;
    if (state.dayAnchor || !state.sel) return;
    if (state.sel === was) { state.sel = null; state.rows = []; toast(`날짜가 바뀌어 오늘(${+today.slice(5, 7)}/${+today.slice(8)}) 보고서로 넘어왔어요`); }
    load();
  }
  dayRoll.now = todayKst();
  setInterval(dayRoll, 15000); addEventListener('focus', dayRoll); addEventListener('online', dayRoll); document.addEventListener('visibilitychange', dayRoll);

  const setHolidays = list => { state.holidays = {}; (list || []).forEach(h => { state.holidays[h.date] = h; }); };
  // 설정: 휴일 관리(관리자=미스타전 코드만 추가·삭제, 나머지는 보기)
  // 메뉴 권한 (관리자가 설정에서 사람별로 끔). 관리자는 항상 전부.
  const PERMS = [['calendar', '콘텐츠 스튜디오'], ['daily', '일간보고서'], ['director', '원장님 워크시트'], ['team', '마케팅 공용'], ['team:check', '└ 업무 체크'], ['hospital', '연월차 캘린더'], ['revenue', '월간 매출표'], ['trial', '체험단'], ['calls', '광고 콜 DB'], ['stock', '간호·피부 재고 관리'], ['overtime', '오버타임'], ['overtime:dl', '└ 오버타임 엑셀·히스토리'], ['offsheet', '오프표 · 연차'], ['offsheet:dl', '└ 오프표 엑셀·히스토리']];
  const can = k => !(state.deny || []).includes(k);
  const canEdit = k => state.admin || (can(k) && !(state.ro || []).includes(k)); // 보기 전용 메뉴는 화면도 읽기만
  // 메모·회의록: 마케터·고객케어팀(상담·코디)·원장님·관리자는 기본으로 보이고, 나머지는 '메뉴 순서 편집'에서 직접 켠다
  const memoDefault = () => state.admin || state.marketer || state.dir?.me === DIRECTOR_WHO || ['상담', '코디'].includes(staffOf(state.dir?.me || '').team);
  const memoOn = () => { try { const v = localStorage.memoMenu; return v == null ? memoDefault() : v === '1'; } catch { return memoDefault(); } };
  function applyMemo() {
    const on = memoOn(); document.querySelectorAll('[data-view="memo"]').forEach(b => { b.classList.toggle('opt-off', !on); const t = b.querySelector('.nav-opt'); if (t) { t.textContent = on ? '숨기기' : '보이기'; t.setAttribute('aria-pressed', on); } });
    if (!on) window.MemoHub?.close?.();
    navCats();
  }
  function applyPerms() {
    ['calendar', 'daily', 'director', 'team', 'hospital', 'revenue', 'trial', 'calls', 'stock', 'overtime', 'offsheet'].forEach(k => document.querySelectorAll(`[data-view="${k}"]:not(.gear)`).forEach(b => b.classList.toggle('perm-off', !can(k))));
    document.querySelectorAll('[data-team]').forEach(b => b.classList.toggle('perm-off', !can('team:' + b.dataset.team))); navCats();
    const goKey = { sheet: 'director' }; document.querySelectorAll('[data-go]').forEach(b => b.classList.toggle('perm-off', !can(goKey[b.dataset.go] || b.dataset.go)));
    if (state.revOnly) { if (state.view !== 'revenue') setView('revenue'); return; } // 매출표 전용 계정
    const mkt = ['calendar', 'daily', 'team'].some(k => can(k)); document.querySelectorAll('[data-view="home"]').forEach(b => b.classList.toggle('perm-off', !mkt)); navCats();
    if (state.view === 'home' && !mkt) return setView('clinic');
    if (state.view && !['home', 'clinic', 'settings', 'me'].includes(state.view) && !can(state.view === 'daily' && isDirector() ? 'director' : state.view)) setView('clinic');
  }
  // 직원 계정: 목록 → 누르면 오른쪽 슬라이드 패널에서 접속 코드 만들기·바꾸기·지우기
  async function loadAccounts() { try { state.accounts = (await api.post({ action: 'accounts', op: 'list' })).accounts; } catch (e) { toast(e.message); } paintAccounts(); paintOrg(); } // 계정 목록이 조직도 기준이라 함께 다시 그림
  function paintAccounts() {
    const box = document.querySelector('#settingsHub .acct-box'); if (!box || !state.accounts) return;
    const acc = state.accounts, names = [...new Set(acc.map(a => a.name))], staff = staffAll(), nameless = staff.filter(p => !names.includes(p.name));
    const label = n => n === DIRECTOR_WHO ? '원장님' : staffOf(n).label || disp(n), team = n => staff.find(p => p.name === n)?.team || (n === DIRECTOR_WHO ? '원장님' : '');
    document.querySelector('#settingsHub .acct-count').textContent = names.length + '명';
    box.innerHTML = `<ul class="acct-list">${names.map(n => { const cs = acc.filter(a => a.name === n); return `<li><button type="button" class="acct-row" data-name="${esc(n)}"><i class="lv-dot" style="--pc:${esc(staffOf(n).color || '#8b95a1')}"></i><b>${esc(label(n))}</b><span>${esc(team(n))}</span><small>코드 ${cs.length}개</small><i class="acct-go" aria-hidden="true">›</i></button></li>`; }).join('')}
      ${nameless.map(p => `<li><button type="button" class="acct-row acct-none" data-name="${esc(p.name)}"><i class="lv-dot" style="--pc:${esc(p.color)}"></i><b>${esc(p.label)}</b><span>${esc(p.team || '')}</span><small>계정 없음 · 만들기</small><i class="acct-go" aria-hidden="true">›</i></button></li>`).join('')}</ul>
      <button type="button" class="acct-add">+ 새 계정 (간호·피부 공용 등)</button>`;
    box.onclick = e => { const r = e.target.closest('.acct-row'); if (r) return acctPanel(r.dataset.name); if (e.target.closest('.acct-add')) acctPanel(''); };
  }
  function acctPanel(name) {
    const panelOpener = document.activeElement;
    const previousPanel = document.querySelector('.slide-panel'); previousPanel?._releaseFocus?.(false); previousPanel?.remove();
    const codes = (state.accounts || []).filter(a => name && a.name === name), gen = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
    const base = !!name && C.PEOPLE.some(p => p.name === name), canRemove = !!name && name !== DIRECTOR_WHO && !base, label = name === DIRECTOR_WHO ? '원장님' : (name ? staffOf(name).label : ''); // 기본 명단(마케터·관리자)은 config.js 사람이라 여기서 뺄 수 없음
    const wrap = el(`<div class="slide-panel" role="dialog" aria-modal="true" aria-label="직원 계정 설정"><div class="sp-dim"></div><aside class="sp-sheet">
      <header class="sp-head"><h2>${name ? esc(name === DIRECTOR_WHO ? '원장님' : staffOf(name).label) : '새 계정'}</h2><button type="button" class="sp-x" aria-label="닫기">${icon('x', 18)}</button></header>
      ${name ? '' : '<label class="sp-field">이름<input name="name" maxlength="20" placeholder="예: 간호공용" required></label>'}
      <div class="sp-codes">${codes.map(a => `<div class="sp-code"><code>${esc(a.code)}</code><button type="button" data-edit="${esc(a.code)}">바꾸기</button><button type="button" class="sp-del" data-del="${esc(a.code)}">지우기</button></div>`).join('') || '<p class="muted">아직 접속 코드가 없어요</p>'}</div>
      <form class="sp-form"><label class="sp-field"><span class="sp-lbl">${codes.length ? '접속 코드 추가' : '접속 코드'}</span><span class="sp-row"><input name="code" minlength="4" maxlength="40" required autocomplete="off" spellcheck="false" value="${gen()}"><button type="button" class="sp-gen">새로 만들기</button></span></label><input type="hidden" name="was"><button class="primary">저장</button></form>
      <p class="muted sp-note">코드는 본인에게만 전달하세요. 메뉴 권한은 설정 → 메뉴 권한에서 바꿔요.</p>
      ${canRemove ? `<div class="sp-remove-box"><button type="button" class="sp-remove danger">직원·계정 삭제</button><p class="muted sp-note">접속 코드가 없거나 더 이상 쓰지 않는 직원을 직원 계정·조직도·메뉴 권한에서 지워요. 지난 연월차 기록은 남아요.</p></div>` : ''}
      ${base && name !== DIRECTOR_WHO ? '<p class="muted sp-note">기본 명단(마케터)에 있는 사람이라 명단에서는 빠지지 않아요. 접속만 막으려면 위에서 코드를 지우세요.</p>' : ''}</aside></div>`);
    document.body.append(wrap); requestAnimationFrame(() => wrap.classList.add('open'));
    const close = () => { wrap._releaseFocus?.(); wrap.classList.remove('open'); setTimeout(() => wrap.remove(), 280); };
    const f = wrap.querySelector('.sp-form');
    wrap.querySelector('.sp-dim').onclick = wrap.querySelector('.sp-x').onclick = close;
    wrap._releaseFocus = window.UiKit.focusScope(wrap, { onEscape: close, returnFocus: panelOpener, background: [document.querySelector('.app'), $('menuBtn'), $('meBtn'), $('bellBtn')] });
    wrap.querySelector('.sp-gen').onclick = () => { f.code.value = gen(); f.code.focus(); };
    const save = async body => { try { const j = await api.post({ action: 'accounts', ...body }); state.accounts = j.accounts; state.perms = j.perms || state.perms; state.staff = j.staff || state.staff; if (body.name && !state.members.includes(body.name)) state.members.push(body.name); toast('계정을 저장했습니다'); paintAccounts(); paintOrg(); close(); } catch (err) { toast(err.message); } };
    wrap.querySelector('.sp-codes').onclick = e => {
      const ed = e.target.closest('[data-edit]'); if (ed) { f.was.value = ed.dataset.edit; f.code.value = ed.dataset.edit; wrap.querySelector('.sp-lbl').textContent = '접속 코드 바꾸기'; f.code.select(); return; }
      const d = e.target.closest('[data-del]'); if (d) ask('이 코드로는 더 이상 접속할 수 없어요.', { title: '접속 코드를 지울까요?', ok: '지우기', danger: true }).then(ok => ok && save({ op: 'delete', was: d.dataset.del }));
    };
    f.onsubmit = e => { e.preventDefault(); save({ op: 'save', name: name || wrap.querySelector('input[name=name]').value.trim(), newCode: f.code.value.trim(), was: f.was.value }); };
    const rm = wrap.querySelector('.sp-remove');
    if (rm) rm.onclick = () => ask(codes.length ? `접속 코드 ${codes.length}개도 함께 지워져 더 이상 접속할 수 없어요. 지난 연월차 기록은 남아요.` : '접속 코드가 없거나 더 이상 쓰지 않는 직원을 직원 계정·조직도·메뉴 권한에서 지워요. 지난 연월차 기록은 남아요.', { title: `${label}을(를) 지울까요?`, ok: '삭제', danger: true }).then(ok => ok && removePerson());
    const removePerson = async () => { // 계정·권한·직원 명단에서 지운다(서버가 지난 연월차 기록은 남김)
      try {
        const j = await api.post({ action: 'accounts', op: 'removePerson', name });
        if (j.staff && j.staff.some(s => s.name === name)) throw new Error('서버가 아직 삭제를 처리하지 못했어요(서버 재배포 필요)'); // 옛 서버는 모르는 요청을 그냥 넘김
        state.accounts = j.accounts || []; state.perms = j.perms || state.perms; state.staff = j.staff || state.staff; state.members = (state.members || []).filter(n => n !== name);
        document.querySelectorAll('#settingsHub .perm-table th[data-who]').forEach(th => { if (th.dataset.who === name) th.remove(); });
        document.querySelectorAll('#settingsHub .perm-table td[data-who]').forEach(td => { if (td.dataset.who === name) td.remove(); }); // 메뉴 권한 표에서 그 사람 열만(열림 상태·스크롤 그대로)
        paintAccounts(); paintOrg(); close(); toast(`${label} 계정을 지웠어요`);
      } catch (err) { toast(err.message); }
    };
  }
  /* ---------- 메뉴 권한: 없음 · 보기 · 편집 3단계 표 ---------- */
  // 사람(행) × 메뉴(열). 칸을 누르면 없음 → 보기 → 편집 순서로 바뀌고, 누른 채 끌면 같은 값으로 칠해진다. 행 왼쪽 「역할」로 한 줄을 채우고 칸으로 예외를 둔다.
  const LV = { none: ['없음', '—'], view: ['보기', '👁'], edit: ['편집', '✎'] }, LV_NEXT = { none: 'view', view: 'edit', edit: 'none' };
  const lvOf = (n, k) => (state.perms[n] || []).includes(k) ? 'none' : ((state.permsRo || {})[n] || []).includes(k) ? 'view' : 'edit';
  const ADMIN_ONLY = ['offsheet', 'offsheet:dl']; // 서버(OFF_ONLY_ADMIN_)가 관리자에게만 여는 메뉴: 표에서도 잠가 보여 준다
  const adminOnly = (n, k) => ADMIN_ONLY.includes(k) && staffOf(n).name !== '차가영'; // 실장님만 예외(서버 LEAVE_MANAGERS 와 같게)
  const lvSeg = (n, k) => { if (adminOnly(n, k)) return '<small class="muted">관리자만</small>'; const v = lvOf(n, k); return `<span class="lv-seg" role="group" aria-label="${esc(k)}" data-k="${k}" data-v="${v}">${Object.entries(LV).map(([x, [t]]) => `<button type="button" data-v="${x}" aria-pressed="${x === v}">${t}</button>`).join('')}</span>`; };
  const ROLE_PRESETS = {
    '마케터': { calendar: 'edit', daily: 'edit', director: 'edit', team: 'edit', 'team:check': 'edit', hospital: 'edit', revenue: 'edit', trial: 'edit', calls: 'edit', stock: 'none', overtime: 'none', offsheet: 'view' },
    '원장님': { calendar: 'view', daily: 'view', director: 'edit', team: 'none', 'team:check': 'none', hospital: 'edit', revenue: 'edit', trial: 'view', calls: 'view', stock: 'view', overtime: 'view', 'overtime:dl': 'view', offsheet: 'view', 'offsheet:dl': 'view' },
    '고객케어(상담·코디)': { hospital: 'edit', trial: 'edit', calls: 'edit', offsheet: 'view' },
    '간호·피부': { hospital: 'edit', stock: 'edit', offsheet: 'view' },
    '일반 직원': { hospital: 'edit', offsheet: 'view' },
    '전체 보기만': Object.fromEntries(PERMS.map(([k]) => [k, 'view']))
  };
  // 팀이 바뀌면 메뉴 기본값도 바뀌므로, 직원 명단을 저장한 뒤엔 서버가 다시 계산한 권한 표를 받는다
  async function saveStaffList(staff) { const j = await api.post({ action: 'staffSave', staff }); state.staff = j.staff || []; if (j.perms) { state.perms = j.perms; state.permsRo = j.permsRo || state.permsRo; state.permsV = j.permsV; } }
  async function savePerms(perms, ro) { const j = await api.post({ action: 'permsSave', perms, ro, v: state.permsV }); state.permsV = j.permsV; state.perms = j.perms || perms; state.permsRo = j.permsRo || ro; return j; }
  async function saveCalendarModes(changes) {
    if (!changes.length) return;
    const j = await api.post({ action: 'calendarPermissionSave', changes });
    if (!Array.isArray(j.leavePerms)) throw new Error('연월차 권한 저장 응답을 확인하지 못했어요');
    state.leavePerms = j.leavePerms; if (applyIdentity.raw) applyIdentity.raw.leavePerms = j.leavePerms;
    if (state.admin) j.leavePerms.forEach(r => {
      state.perms[r.name] = (state.perms[r.name] || []).filter(k => k !== 'hospital');
      state.permsRo[r.name] = (state.permsRo[r.name] || []).filter(k => k !== 'hospital');
      if (r.mode === 'none') state.perms[r.name].push('hospital');
      if (r.mode === 'view') state.permsRo[r.name].push('hospital');
    });
  }
  function renderDelegatedSettings(box) {
    const list = state.leavePerms, draft = new Map(list.map(r => [r.name, r.mode]));
    const row = r => `<li class="hol-list-row"${r.locked ? ' style="opacity:.55;background:var(--grey50)"' : ''}><b>${esc(staffOf(r.account).label || r.account)}</b> <span class="lv-seg" role="group" aria-label="${esc(r.account)} 연월차 권한">${Object.entries(LV).map(([v,a]) => `<button type="button" role="button" data-role="${v}" data-staff="${esc(r.name)}" aria-pressed="${r.mode === v}"${r.locked ? ' disabled' : ''}>${a[0]}</button>`).join('')}</span></li>`;
    box.innerHTML = `<div class="dir-head"><h1>설정</h1></div><section class="sec"><h2>메뉴 권한 · 연월차</h2><p class="muted">없음은 사이드바와 조회를 숨기고, 보기는 조회만, 편집은 본인 일정의 등록·취소를 허용해요. 마케팅팀 영역과 내 계정은 여기서 바꿀 수 없어요.</p>
      <h3>마케팅팀 <small>잠김</small></h3><ul class="hol-list">${list.filter(r => r.marketing).map(row).join('')}</ul>
      <h3>그 외 직원</h3><ul class="hol-list">${list.filter(r => !r.marketing).map(row).join('')}</ul><button type="button" class="primary leave-perm-save" disabled>권한 저장</button></section>`;
    const save = box.querySelector('.leave-perm-save'), edits = () => list.filter(r => !r.locked && draft.get(r.name) !== r.mode).map(r => ({name:r.name,mode:draft.get(r.name)}));
    box.querySelectorAll('[data-staff]:not(:disabled)').forEach(b => b.onclick = () => { draft.set(b.dataset.staff, b.dataset.role); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save.disabled = !edits().length; });
    save.onclick = async () => {
      const changes = edits(); if (!changes.length || !await ask(`${changes.length}명의 연월차 권한이 바뀌어요. 편집 권한을 받으면 본인 일정의 등록·취소를 할 수 있어요.`, {title:'연월차 권한을 저장할까요?',ok:'저장'})) return;
      save.disabled = true;
      try { await saveCalendarModes(changes); renderSettings(); toast('연월차 권한을 저장했어요'); } catch (err) { toast(err.message); save.disabled = false; }
    };
  }
  function permMatrix(box) {
    if (!state.permsV) { box.innerHTML = '<p class="muted" role="status">최신 권한을 불러오는 중이에요…</p>'; return; }
    const keys = PERMS.map(([k]) => k), short = { calendar: '콘텐츠', daily: '일간보고서', director: '원장님', team: '마케팅 공용', 'team:check': '업무 체크', hospital: '연월차', revenue: '매출표', trial: '체험단', calls: '콜 DB', stock: '재고', overtime: '오버타임', 'overtime:dl': '오버타임 엑셀', offsheet: '오프표', 'offsheet:dl': '오프표 엑셀' };
    const draft = {}; (state.members || []).forEach(n => { draft[n] = Object.fromEntries(keys.map(k => [k, lvOf(n, k)])); });
    const orig = JSON.parse(JSON.stringify(draft)); let q = '', paint = null;
    const teamOf = n => n === DIRECTOR_WHO ? '원장님' : C.PEOPLE.some(p => p.name === n && !p.director) ? '마케팅' : (staffOf(n).team || '미지정');
    const dirty = () => Object.keys(draft).reduce((c, n) => c + keys.filter(k => draft[n][k] !== orig[n][k]).length, 0);
    const cell = (n, k) => { if (adminOnly(n, k)) return `<span class="pm-fix lv-none" title="${esc(short[k])}: 관리자만 볼 수 있어요">관리자만</span>`; const v = draft[n][k]; return `<button type="button" class="pm-c lv-${v}${v !== orig[n][k] ? ' chg' : ''}" data-n="${esc(n)}" data-k="${k}" aria-label="${esc(disp(n))} · ${esc(short[k])}: ${LV[v][0]}" title="${esc(short[k])}: ${LV[v][0]} (눌러서 바꾸기)"><i aria-hidden="true">${LV[v][1]}</i><span>${LV[v][0]}</span></button>`; };
    // 관리자(미스타전) 줄: 늘 전부 편집이라 보여만 주고 잠근다(스스로 권한을 꺼서 못 들어오는 일 방지)
    const adminRow = () => { const n = state.dir.me; return !n || q && !(n + disp(n) + '관리자').includes(q) ? '' : `<tr class="pm-team"><th colspan="${keys.length + 1}">관리자 <small>항상 전부 편집 · 잠김</small></th></tr><tr class="pm-admin"><th scope="row" class="pm-who"><div><b>${esc(disp(n))}</b>${disp(n) !== n ? `<small>${esc(n)}</small>` : ''}</div></th>${keys.map(k => `<td data-l="${esc(short[k])}"><span class="pm-fix lv-edit" title="${esc(short[k])}: 관리자는 항상 편집">✎ 편집</span></td>`).join('')}</tr>`; };
    const barHtml = nd => `<span>${nd ? `바뀐 칸 <b>${nd}</b>개` : '바뀐 칸이 없어요'}</span><button type="button" class="pm-undo"${nd ? '' : ' disabled'}>되돌리기</button><button type="button" class="primary pm-save"${nd ? '' : ' disabled'}>권한 저장</button>`;
    const paintAll = () => {
      const names = Object.keys(draft).filter(n => !q || (n + disp(n) + teamOf(n)).includes(q)), groups = {};
      names.forEach(n => (groups[teamOf(n)] ||= []).push(n));
      const dr = t => { const i = DEPTS.indexOf(t); return i < 0 ? 99 : i; }, order = ['마케팅', '원장님', ...Object.keys(groups).filter(t => t !== '마케팅' && t !== '원장님').sort((a, b) => dr(a) - dr(b) || a.localeCompare(b, 'ko'))].filter(t => groups[t]), nd = dirty();
      if (!box.querySelector('.pm-q')) { // 검색칸은 한 번만 만든다: 입력 중에 다시 만들면 아이폰 키보드와 한글 조합이 끊긴다
        box.innerHTML = `<div class="pm-top"><p class="muted">칸을 누르면 <b class="lv-txt lv-none">없음</b> → <b class="lv-txt lv-view">보기</b> → <b class="lv-txt lv-edit">편집</b> 순서로 바뀌어요. 마우스로 누른 채 끌면 같은 값으로 한 번에 칠해져요(아이패드·폰은 톡 눌러야만 바뀌고, 스크롤로는 안 바뀌어요). 저장 전에 한 번 더 확인해요. 「역할로 채우기」로 한 줄을 채운 뒤 필요한 칸만 바꾸세요. <span class="pm-pc">맨 위 메뉴 이름을 누르면 그 열 전체가 바뀌어요.</span> 관리자는 항상 전부 편집이에요. 재고·콜 DB·오버타임은 팀에 따라 처음 값이 다르고, 여기서 켜면 다른 팀 사람에게도 보여요.</p>
        <input type="search" class="pm-q" placeholder="이름·팀 검색" aria-label="이름·팀 검색"></div><div class="pm-list"></div>`;
        const qi = box.querySelector('.pm-q'); qi.oninput = () => { q = qi.value.trim(); paintAll(); };
      }
      box.querySelector('.pm-list').innerHTML = `<div class="pm-wrap"><table class="pm-table"><thead><tr><th scope="col" class="pm-who">사람</th>${keys.map(k => `<th scope="col"><button type="button" class="pm-col" data-k="${k}" title="이 열 전체 바꾸기">${esc(short[k])}</button></th>`).join('')}</tr></thead>
        <tbody>${adminRow()}${order.map(t => `<tr class="pm-team"><th colspan="${keys.length + 1}">${esc(t)} <small>${groups[t].length}명</small></th></tr>${groups[t].map(n => `<tr><th scope="row" class="pm-who"><div><b>${esc(disp(n))}</b>${disp(n) !== n ? `<small>${esc(n)}</small>` : ''}</div><select class="pm-role" data-n="${esc(n)}" aria-label="${esc(disp(n))} 역할로 채우기"><option value="">역할로 채우기…</option>${Object.keys(ROLE_PRESETS).map(r => `<option>${esc(r)}</option>`).join('')}</select></th>${keys.map(k => `<td data-l="${esc(short[k])}">${cell(n, k)}</td>`).join('')}</tr>`).join('')}`).join('')}</tbody></table></div>
        <div class="pm-bar${nd ? ' on' : ''}" role="status">${barHtml(nd)}</div>`;
    };
    const setCell = (n, k, v) => { if (!draft[n] || draft[n][k] === v || adminOnly(n, k)) return; draft[n][k] = v; const b = box.querySelector(`.pm-c[data-n="${CSS.escape(n)}"][data-k="${k}"]`); if (b) b.outerHTML = cell(n, k); };
    const bar = () => { const nd = dirty(), b = box.querySelector('.pm-bar'); b.classList.toggle('on', !!nd); b.innerHTML = barHtml(nd); };
    let pt = 'mouse'; // 터치·펜은 스크롤하다 바뀌지 않게 누른 순간이 아니라 click(짧게 톡 누름)에서만, 끌어 칠하기는 마우스만
    box.onpointerdown = e => { pt = e.pointerType; const c = e.target.closest('.pm-c'); if (!c || e.button !== 0 || pt !== 'mouse') return; e.preventDefault(); paint = LV_NEXT[draft[c.dataset.n][c.dataset.k]]; setCell(c.dataset.n, c.dataset.k, paint); bar(); };
    box.onpointerover = e => { if (!paint) return; const c = e.target.closest('.pm-c'); if (c && c.dataset.k !== 'hospital') { setCell(c.dataset.n, c.dataset.k, paint); bar(); } };
    addEventListener('pointerup', () => { paint = null; });
    box.onkeydown = e => { const c = e.target.closest('.pm-c'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const n = c.dataset.n, k = c.dataset.k; setCell(n, k, LV_NEXT[draft[n][k]]); bar(); box.querySelector(`.pm-c[data-n="${CSS.escape(n)}"][data-k="${k}"]`)?.focus(); } };
    box.onchange = e => { const s = e.target.closest('.pm-role'); if (!s || !s.value) return; const pr = ROLE_PRESETS[s.value]; keys.filter(k => k !== 'hospital').forEach(k => setCell(s.dataset.n, k, pr[k] || 'none')); s.value = ''; bar(); };
    box.onclick = async e => {
      const tc = e.target.closest('.pm-c'); if (tc && pt !== 'mouse') { setCell(tc.dataset.n, tc.dataset.k, LV_NEXT[draft[tc.dataset.n][tc.dataset.k]]); bar(); return; }
      const col = e.target.closest('.pm-col');
      if (col) { const k = col.dataset.k; if (k === 'hospital') return toast('연월차는 직원별 칸에서 바꿔 주세요'); const names = [...box.querySelectorAll(`.pm-c[data-k="${k}"]`)].map(b => b.dataset.n); if (!names.length) return; const v = LV_NEXT[draft[names[0]][k]]; names.forEach(n => setCell(n, k, v)); bar(); return; }
      if (e.target.closest('.pm-undo')) { Object.keys(orig).forEach(n => { draft[n] = { ...orig[n] }; }); paintAll(); return; }
      const sv = e.target.closest('.pm-save'); if (!sv) return;
      const who = Object.keys(draft).filter(n => keys.some(k => draft[n][k] !== orig[n][k])).map(disp);
      const calendarChanges = Object.keys(draft).filter(n => draft[n].hospital !== orig[n].hospital).map(n => ({ name: n, mode: draft[n].hospital }));
      if (!await ask(`${who.join(', ')}의 권한 ${dirty()}칸이 바뀌어요.${calendarChanges.some(p => p.mode === 'edit') ? ' 연월차 편집은 본인 일정 등록·취소를 허용해요. 차 실장님은 마케팅팀 외 직원 일정도 관리할 수 있어요.' : ''}`, { title: '권한을 저장할까요?', ok: '저장' })) return; sv.disabled = true;
      const perms = {}, ro = {}; Object.keys(draft).forEach(n => { perms[n] = keys.filter(k => draft[n][k] === 'none'); ro[n] = keys.filter(k => draft[n][k] === 'view'); });
      try { if (Object.keys(draft).some(n => keys.some(k => k !== 'hospital' && draft[n][k] !== orig[n][k]))) await savePerms(perms, ro); await saveCalendarModes(calendarChanges); Object.keys(draft).forEach(n => { orig[n] = { ...draft[n] }; }); paintAll(); toast('권한을 저장했어요. 각자 새로고침하면 적용돼요'); } catch (err) { toast(err.message); sv.disabled = false; }
    };
    paintAll();
  }
  function renderSettings() {
    const box = $('settingsHub'), adm = state.admin, y = todayKst().slice(0, 4);
    if (!adm && state.leavePerms) { renderDelegatedSettings(box); return; }
    const list = Object.values(state.holidays).filter(h => h.date >= y).sort((a, b) => a.date < b.date ? -1 : 1);
    box.innerHTML = `<div class="dir-head"><h1>설정</h1><p>${adm ? '관리자(미스타전)로 접속했습니다. 휴일을 추가·삭제할 수 있습니다.' : '휴일 추가·삭제는 관리자(미스타전)만 할 수 있습니다. 여기서는 볼 수만 있습니다.'}</p></div>
      <details class="sec fold" data-fold="hol"><summary><h3>휴일 관리 <small class="sec-count">${list.length}일</small></h3></summary><p class="muted">공휴일은 Google 캘린더에서 자동으로 가져옵니다(노동절 제외). 회사 휴무일만 직접 추가하세요.</p>
      ${adm ? '<form class="hol-add"><input type="date" required aria-label="날짜"><input placeholder="이름 (예: 창립기념일)" aria-label="휴일 이름" maxlength="40"><button class="primary">추가</button></form>' : ''}
      <ul class="hol-list">${list.map(h => `<li><span>${h.date.slice(2).replace(/-/g, '.')} (${WD[new Date(h.date + 'T00:00:00').getDay()]})</span><b>${esc(h.name)}</b>${h.source === 'manual' && adm ? `<button type="button" data-date="${h.date}" aria-label="${esc(h.name)} 삭제">${icon('x', 14)}</button>` : `<small>${h.source === 'manual' ? '회사 휴무' : '공휴일'}</small>`}</li>`).join('')}</ul></details>
      ${adm ? `<details class="sec fold perm-sec" data-fold="perm"><summary><h3>메뉴 권한</h3></summary><details class="pm-help"><summary class="muted">연월차 권한 도움말</summary><p class="muted">연월차: <b>없음</b>은 메뉴 숨김·조회 차단, <b>보기</b>는 읽기만, <b>편집</b>은 본인 일정 등록·취소 권한이에요. 차 실장님은 마케팅팀 외 직원 일정도 관리할 수 있어요.</p></details><div class="pm-box"></div></details>` : ''}
      ${adm ? '<details class="sec fold" data-fold="org"><summary><h3>조직도 <small class="sec-count org-count"></small></h3></summary><p class="muted">사람을 누르면 본명 · 부서 · 직책 · 입사일을 직접 고칠 수 있어요. 직원이 비워 둔 정보도 여기서 채워요.</p><div class="org-box"></div></details>' : ''}
      ${adm ? '<details class="sec fold" data-fold="acct"><summary><h3>직원 계정 <small class="sec-count acct-count"></small></h3></summary><p class="muted">사람을 누르면 오른쪽에서 설정 창이 열려요. 접속 코드를 만들어 전달하면 그 사람 계정이 돼요. 새 계정은 연월차 캘린더만 보이게 시작하고, 메뉴 권한에서 더 켤 수 있어요.</p><div class="acct-box"><p class="muted">불러오는 중…</p></div></details>' : ''}
      <p class="ver-line">화면 버전 <b>${esc((document.querySelector('script[src*="app.js"]')?.src.match(/v=(\d+)/) || [])[1] || '?')}</b> · 서버 버전 <b>${esc(state.sv || '예전 버전(재배포 필요)')}</b></p>
      <details class="sec fold" data-fold="tagtrash"><summary><h3>태그 휴지통 <small class="sec-count">${state.deletedTags.length}개</small></h3></summary><p class="muted">업무에 붙은 태그 칩을 누르면 이름·색을 고치거나 지울 수 있어요. 지운 태그는 여기서 복원해요.</p><ul class="hol-list tag-trash-set">${state.deletedTags.map(t => `<li><span>${esc(t.tag)})</span><b>${esc(t.label || t.tag)}</b><button type="button" data-restore="${esc(t.tag)}">복원</button></li>`).join('') || '<li class="muted">비어 있어요</li>'}</ul></details>
      <details class="sec fold" data-fold="menu"><summary><h3>메뉴</h3></summary><p class="muted">사이드바 아래 '메뉴 순서 편집'으로 대메뉴 순서를 바꿀 수 있습니다(브라우저마다 저장).</p></details>`;
    if (adm) { loadAccounts(); window.Signups?.settings(box); paintOrg(); }
    settingsPanes(box);
    box.querySelector('.tag-trash-set').onclick = e => { const b = e.target.closest('[data-restore]'); if (b) tagTrash('tagRestore', b.dataset.restore).then(() => renderSettings()); };
    const pmBox = box.querySelector('.pm-box'); if (pmBox) permMatrix(pmBox);
    const edit = async body => { try { setHolidays((await api.post(body)).holidays); state.dates = workDates(C.DAYS); renderSettings(); render(); } catch (e) { toast(e.message); } };
    const f = box.querySelector('.hol-add'); if (f) f.onsubmit = e => { e.preventDefault(); const [d, n] = f.querySelectorAll('input'); edit({ action: 'holidayAdd', date: d.value, name: n.value }); };
    box.querySelector('.hol-list').onclick = e => { const b = e.target.closest('[data-date]'); if (b) edit({ action: 'holidayDelete', date: b.dataset.date }); };
  }
  // 설정 화면 틀: PC는 왼쪽 목록에서 고르면 오른쪽에 하위 설정이 밀려 들어오고(맥 Finder처럼), 900px 이하는 목록 → 상세 화면. 덜 쓰는 항목은 아래 '기타'로
  const SET_ORDER = ['acct', 'perm', 'org', 'glogin', 'hol', 'tagtrash', 'menu'], SET_LOW = ['hol', 'tagtrash', 'menu'], setMobile = () => matchMedia('(max-width:900px)').matches;
  function settingsPanes(box) {
    const ds = [...box.querySelectorAll('details.fold')].sort((a, b) => SET_ORDER.indexOf(a.dataset.fold) - SET_ORDER.indexOf(b.dataset.fold));
    const hub = el('<div class="set-hub"><nav class="set-nav" aria-label="설정 항목"></nav><div class="set-body"></div></div>'), nav = hub.firstChild, body = hub.lastChild;
    ds.forEach((d, i) => {
      const k = d.dataset.fold, h = d.querySelector('summary h3'), name = h.firstChild.textContent.trim(), cnt = h.querySelector('small');
      if (SET_LOW.includes(k) && !SET_LOW.includes(ds[i - 1]?.dataset.fold)) nav.append(el('<p class="set-cat">기타</p>'));
      const b = el(`<button type="button" class="set-item" data-k="${k}" aria-controls="set-${k}"><span>${esc(name)}</span><i aria-hidden="true">›</i></button>`); if (cnt) b.querySelector('span').after(cnt); nav.append(b);
      const pane = el(`<section class="${d.className.replace('fold', 'set-pane')}" id="set-${k}" aria-label="${esc(name)}" hidden><div class="set-ph"><button type="button" class="set-back" aria-label="설정 목록으로"><i aria-hidden="true">‹</i>설정</button><h2>${esc(name)}</h2></div></section>`);
      d.querySelector('summary').remove(); pane.append(...d.childNodes); body.append(pane); d.remove();
    });
    nav.append(box.querySelector('.ver-line')); box.append(hub);
    const show = (k, anim) => {
      if (!box.querySelector('#set-' + k)) k = SET_ORDER.find(x => box.querySelector('#set-' + x));
      state.setPane = k; setPref('set:pane', k);
      nav.querySelectorAll('.set-item').forEach(b => b.setAttribute('aria-current', String(b.dataset.k === k)));
      body.querySelectorAll('.set-pane').forEach(p => { p.hidden = p.id !== 'set-' + k; if (anim && !p.hidden) { p.classList.remove('set-in'); void p.offsetWidth; p.classList.add('set-in'); } });
    };
    const open = on => box.classList.toggle('set-detail', on);
    nav.onclick = e => { const b = e.target.closest('.set-item'); if (!b) return; show(b.dataset.k, true); if (setMobile()) { open(true); history.pushState({ v: 'settings', set: b.dataset.k }, ''); scrollTo({ top: 0, behavior: 'instant' }); } };
    body.onclick = e => { if (e.target.closest('.set-back')) history.state?.set ? history.back() : open(false); };
    show(state.setPane || pref('set:pane', SET_ORDER[0])); open(setMobile() && !!history.state?.set);
  }
  addEventListener('popstate', e => { if (state.view === 'settings' && !e.state?.set) $('settingsHub').classList.remove('set-detail'); });
  // 조직도(관리자): 팀별로 사람을 보여 주고, 누르면 본명·부서·직책·입사일을 직접 지정
  const ORG = [['마케팅팀', ['마케팅']], ['고객케어팀', ['상담', '코디']], ['간호·피부팀', ['간호', '피부']]], POSITIONS = ['대표원장', '원장', '실장', '팀장', '주임', '직원'];
  function paintOrg() {
    const box = document.querySelector('#settingsHub .org-box'); if (!box) return;
    const accNames = state.accounts ? new Set(state.accounts.map(a => a.name)) : null;
    const all = staffAll().map(p => ({ ...p, ...((state.staff || []).find(x => x.name === p.name) || {}), label: p.label }));
    (state.accounts || []).forEach(a => { if (!all.some(p => p.name === a.name)) all.push({ name: a.name, label: disp(a.name), team: '', color: PALETTE[3] }); }); // 접속 코드만 있고 직원 명단에는 없던 계정도 함께
    // 계정 목록을 받은 뒤에는 접속 코드가 있는 사람만(원장님은 맨 위에 따로). 관리자(미스타전)도 본인 부서에 그대로 보인다
    const ppl = accNames ? all.filter(p => p.name !== DIRECTOR_WHO && accNames.has(p.name)) : all, rank = p => { const i = POSITIONS.indexOf(p.pos); return i < 0 ? 9 : i; };
    const gSet = new Set((state.accounts || []).filter(a => a.g).map(a => a.name)), gMark = n => gSet.has(n) ? '<span class="org-g" title="구글 로그인 연결됨" aria-label="구글 로그인 연결됨"><svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><path fill="#4285F4" d="M17.6 9.2c0-.6-.1-1.2-.2-1.7H9v3.3h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5z"/><path fill="#34A853" d="M9 18c2.4 0 4.5-.8 5.9-2.2L12 13.6c-.8.5-1.8.9-3 .9-2.3 0-4.3-1.6-5-3.7H1v2.3A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M4 10.7a5.4 5.4 0 0 1 0-3.4V5H1a9 9 0 0 0 0 8l3-2.3z"/><path fill="#EA4335" d="M9 3.6c1.3 0 2.5.5 3.4 1.3L15 2.3A9 9 0 0 0 1 5l3 2.3c.7-2.1 2.7-3.7 5-3.7z"/></svg></span>' : '<span class="org-g off" title="구글 로그인 안 함">미연동</span>';
    const chip = p => `<button type="button" class="org-p" data-n="${esc(p.name)}" style="--pc:${esc(p.color || '#8b95a1')}"><i class="lv-dot"></i><b>${esc(p.name)}${gMark(p.name)}</b><span class="org-tags"><span class="org-dept">${esc(p.team || '부서 없음')}</span>${p.pos ? `<em>${esc(p.pos)}</em>` : '<em class="none">직책 없음</em>'}</span>${p.alias && p.alias !== p.name ? `<small>${esc(p.alias)}</small>` : ''}</button>`;
    const used = new Set(), byTeam = (a, b) => DEPTS.indexOf(a.team) - DEPTS.indexOf(b.team) || rank(a) - rank(b), groups = ORG.map(([t, ds]) => { const m = ppl.filter(p => ds.includes(p.team)).sort(byTeam); m.forEach(p => used.add(p.name)); return [t, m]; }), rest = ppl.filter(p => !used.has(p.name));
    if (rest.length) groups.push(['부서 미지정', rest]);
    document.querySelector('#settingsHub .org-count').textContent = ppl.length + '명';
    const noG = accNames ? [...new Set([...ppl.map(p => p.name), ...state.accounts.map(a => a.name)])].filter(n => n !== DIRECTOR_WHO && !gSet.has(n) && !C.PEOPLE.some(p => p.name === n)) : [];
    box.innerHTML = `<div class="org-top"><span class="org-root">원장님</span></div><div class="org-grid">${groups.map(([t, m]) => `<section class="org-team"><h4>${t} <small>${m.length}</small></h4><div class="org-list">${m.map(chip).join('') || '<p class="muted">아직 없어요</p>'}</div></section>`).join('')}</div>${noG.length ? `<button type="button" class="org-clean danger">구글 로그인 안 한 계정 정리 (${noG.length}명)</button>` : ''}`;
    const cl = box.querySelector('.org-clean'); if (cl) cl.onclick = e => { e.stopPropagation(); orgClean(noG); };
    box.onclick = e => { const b = e.target.closest('[data-n]'); if (b) orgEdit(ppl.find(p => p.name === b.dataset.n)); };
  }
  // 구글 로그인을 안 한 계정을 골라 한 번에 지운다(계정 하나씩 지우는 removePerson 과 같은 요청, 지난 연월차 기록은 서버가 남김)
  function orgClean(names) {
    const d = el(`<dialog class="code-dlg org-dlg" aria-labelledby="ocT"><form method="dialog"><h2 id="ocT">구글 로그인 안 한 계정 정리</h2><p>체크한 사람을 직원 계정·조직도·메뉴 권한·연월차 명단에서 지워요. 접속 코드도 함께 지워져요. 남길 사람은 체크를 풀어 주세요.</p>
      <div class="op-list">${names.map(n => `<label class="oc-row"><input type="checkbox" value="${esc(n)}" checked> <b>${esc(disp(n))}</b>${disp(n) !== n ? ` <small>${esc(n)}</small>` : ''} <small>${esc(staffOf(n).team || '')}</small></label>`).join('')}</div>
      <div class="tr-acts"><button type="button" class="al-x">취소</button><button class="primary danger">삭제</button></div></form></dialog>`);
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('.al-x').onclick = () => d.close();
    d.querySelector('form').onsubmit = async e => { e.preventDefault(); const pick = [...d.querySelectorAll('input:checked')].map(i => i.value); if (!pick.length) return d.close();
      const b = d.querySelector('.primary'); b.disabled = true; let done = 0;
      try { for (const name of pick) { const j = await api.post({ action: 'accounts', op: 'removePerson', name }); state.accounts = j.accounts || state.accounts; state.perms = j.perms || state.perms; state.staff = j.staff || state.staff; state.members = (state.members || []).filter(n => n !== name); done++; b.textContent = `삭제 중 ${done}/${pick.length}`; }
        toast(`${done}명을 지웠어요`); } catch (err) { toast(`${done}명 지운 뒤 멈췄어요: ${err.message}`); }
      d.close(); renderSettings(); };
  }
  // 직원 관리: 사람을 골라 로그인 정보 외 전부(본명·별칭·부서·직책·입사일·생일·메뉴 권한) 수정
  function staffPicker() {
    const ppl = staffAll().map(p => ({ ...p, ...((state.staff || []).find(x => x.name === p.name) || {}), label: p.label }));
    const d = el(`<dialog class="code-dlg org-dlg org-pick" aria-labelledby="opT"><form method="dialog"><h2 id="opT">직원 정보 · 권한 수정</h2><p>고칠 사람을 고르세요. 접속 코드 같은 로그인 정보는 설정 → 직원 계정에서 바꿔요.</p>
      <input type="search" class="op-q" placeholder="이름 검색" aria-label="이름 검색"><div class="op-list">${ppl.map(p => `<button type="button" class="org-p" data-n="${esc(p.name)}" style="--pc:${esc(p.color || '#8b95a1')}"><i class="lv-dot"></i><b>${esc(p.name)}</b>${p.pos ? `<em>${esc(p.pos)}</em>` : '<em class="none">직책 없음</em>'}<small>${[p.team || '부서 미지정', p.alias && p.alias !== p.name ? p.alias : ''].filter(Boolean).map(esc).join(' · ')}</small></button>`).join('')}</div>
      <div class="tr-acts"><button type="button" class="al-x">닫기</button></div></form></dialog>`);
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('.al-x').onclick = () => d.close();
    d.querySelector('.op-q').oninput = e => { const q = e.target.value.trim(); d.querySelectorAll('.op-list [data-n]').forEach(b => { b.hidden = !!q && !b.textContent.includes(q); }); };
    d.querySelector('.op-list').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { d.close(); orgEdit(ppl.find(p => p.name === b.dataset.n)); } };
  }
  function orgEdit(p) {
    const canPerm = state.admin && !!state.permsV && (state.members || []).includes(p.name), oldHospital = lvOf(p.name, 'hospital'), was = Object.fromEntries(PERMS.map(([k]) => [k, lvOf(p.name, k)])); // 메뉴 권한은 접속 계정이 있는 사람만
    const d = el(`<dialog class="code-dlg org-dlg" aria-labelledby="orgT"><form method="dialog"><h2 id="orgT">${esc(p.name)}</h2><p>조직도·연월차 명단·로그인 계정 이름에 함께 반영돼요. 구글 계정 이름과는 따로예요.</p>
      <label>본명<input name="name" maxlength="20" value="${esc(p.name)}" required></label>
      <label>별칭<input name="alias" maxlength="20" value="${esc(p.alias || '')}" placeholder="비우면 본명으로 보여요"></label>
      <label>부서${deptSel(p.team || '')}</label>
      <label>직책<input name="pos" maxlength="20" value="${esc(p.pos || '')}" list="orgPos" placeholder="예: 팀장"><datalist id="orgPos">${POSITIONS.map(x => `<option value="${x}">`).join('')}</datalist></label>
      <div class="org-two"><label>입사일<input type="date" name="hired" value="${esc(p.hired || '')}"></label><label>생일<input type="date" name="birth" value="${esc(p.birth || '')}"></label></div>
      ${canPerm ? `<fieldset class="org-perm"><legend>메뉴 권한 <small>없음 · 보기 · 편집</small></legend>${PERMS.map(([k, l]) => `<div class="op-row"><span>${l.replace('└ ', '')}</span>${lvSeg(p.name, k)}</div>`).join('')}</fieldset>` : state.admin && !state.permsV ? '<p class="muted">메뉴 권한은 최신 값을 불러온 뒤에 바꿀 수 있어요. 잠시 후 다시 열어 주세요.</p>' : state.admin && p.name === state.dir.me ? '<fieldset class="org-perm"><legend>메뉴 권한</legend><p class="muted">관리자 계정이라 모든 메뉴가 항상 편집이에요.</p></fieldset>' : ''}
      <div class="tr-acts"><button type="button" class="al-x">취소</button><button class="primary">저장</button></div></form></dialog>`);
    if (!p.team) d.querySelector('select[name=team]').insertAdjacentHTML('afterbegin', '<option value="" selected>미지정</option>');
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('.al-x').onclick = () => d.close();
    d.querySelectorAll('.lv-seg').forEach(g => g.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; g.dataset.v = b.dataset.v; g.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    d.querySelector('form').onsubmit = async e => { e.preventDefault(); const f = e.target, b = d.querySelector('.primary'); b.disabled = true;
      const v = { name: f.name.value.trim(), alias: f.alias.value.trim(), team: f.team.value, pos: f.pos.value.trim(), hired: f.hired.value, birth: f.birth.value };
      const list = (state.staff || []).map(x => ({ ...x })), i = list.findIndex(x => x.name === p.name);
      if (i >= 0) Object.assign(list[i], v, { was: p.name }); else list.push({ ...v, color: p.color || '', was: p.name });
      try { await saveStaffList(list);
        if (v.name !== p.name && state.members) { state.members = state.members.map(n => n === p.name ? v.name : n); if (state.perms[p.name] && !state.perms[v.name]) { state.perms[v.name] = state.perms[p.name]; delete state.perms[p.name]; } }
        if (canPerm) { const lv = Object.fromEntries([...d.querySelectorAll('.lv-seg')].map(g => [g.dataset.k, g.dataset.v === was[g.dataset.k] ? lvOf(v.name, g.dataset.k) : g.dataset.v])); // 손대지 않은 칸은 새 팀 기준 값 그대로
          const deny = PERMS.map(x => x[0]).filter(k => lv[k] === 'none' || adminOnly(v.name, k)), ro = PERMS.map(x => x[0]).filter(k => lv[k] === 'view');
          if ([...deny].sort().join() !== [...(state.perms[v.name] || [])].sort().join() || [...ro].sort().join() !== [...(state.permsRo[v.name] || [])].sort().join()) await savePerms({ ...state.perms, [v.name]: deny }, { ...state.permsRo, [v.name]: ro });
          if (lv.hospital !== oldHospital) await saveCalendarModes([{name:v.name,mode:lv.hospital}]); }
        toast('직원 정보를 저장했어요'); d.close(); paintOrg(); if (state.view === 'settings') renderSettings(); } catch (err) { toast(err.message); b.disabled = false; }
    };
  }
  function openHolidays() {
    const dlg = el(`<dialog class="code-dlg hol-dlg" aria-labelledby="holTitle"><h2 id="holTitle">휴일 관리</h2><p>공휴일은 Google 캘린더에서 자동으로 가져옵니다. 회사 휴무일만 직접 추가하세요.</p>
      <form class="hol-add"><input type="date" required aria-label="날짜"><input placeholder="이름 (예: 창립기념일)" aria-label="휴일 이름" maxlength="40"><button class="primary">추가</button></form><ul class="hol-list"></ul><button type="button" class="hol-close">닫기</button></dialog>`);
    const list = dlg.querySelector('.hol-list'), [dIn, nIn] = dlg.querySelectorAll('input');
    const paint = () => { list.innerHTML = Object.values(state.holidays).filter(h => h.date >= todayKst().slice(0, 4)).sort((a, b) => a.date < b.date ? -1 : 1)
      .map(h => `<li><span>${h.date.slice(5).replace('-', '.')} (${WD[new Date(h.date + 'T00:00:00').getDay()]})</span><b>${esc(h.name)}</b>${h.source === 'manual' ? `<button type="button" data-date="${h.date}" aria-label="${esc(h.name)} 삭제">${icon('x', 14)}</button>` : '<small>공휴일</small>'}</li>`).join(''); };
    const edit = async body => { try { setHolidays((await api.post(body)).holidays); paint(); state.dates = workDates(C.DAYS); render(); } catch (e) { toast(e.message); } };
    dlg.querySelector('form').onsubmit = e => { e.preventDefault(); edit({ action: 'holidayAdd', date: dIn.value, name: nIn.value }); nIn.value = ''; };
    list.onclick = e => { const b = e.target.closest('[data-date]'); if (b) edit({ action: 'holidayDelete', date: b.dataset.date }); };
    dlg.querySelector('.hol-close').onclick = () => dlg.close();
    dlg.onclose = () => dlg.remove();
    document.body.append(dlg); paint(); dlg.showModal();
  }
  // 빠르게 보이기: 마지막으로 받은 데이터를 브라우저에 두고 먼저 그린 뒤, 서버 응답이 오면 바뀐 것만 다시 그린다
  const cacheGet = k => { try { return JSON.parse(localStorage['c:' + k] || 'null'); } catch { return null; } };
  // 보고서 줄 캐시: 고치는 즉시 함께 갱신해 다시 열어도 방금 넣은 값이 보이게(지운 줄은 화면에서 빠진 뒤에 저장)
  const rowsKey = () => `rows:${state.person}:${state.dates?.[0]}`;
  function keepRows(who = state.person) { const k = 't:' + who; clearTimeout(keepRows[k]); keepRows[k] = setTimeout(() => { if (who === state.person) { if (state.dates?.length) cacheSet(rowsKey(), state.rows); } else if (state.sharedKey && state.shared.every(r => r._who === who)) cacheSet(state.sharedKey, state.shared.map(({ _who, ...r }) => r)); }, 300); }
  // 서버 답이 오는 사이 고치거나 지운 줄은 화면 값을 유지(답은 요청 전 상태라 그대로 쓰면 방금 입력이 사라져 보임)
  function mergeFresh(fresh, t0, local = state.rows) {
    const recent = id => (saveState.touched.get(id) || 0) >= t0; if (![...saveState.touched.values()].some(t => t >= t0)) return fresh;
    const mine = new Map(local.filter(r => recent(r.id)).map(r => [r.id, r]));
    const out = fresh.filter(r => !recent(r.id) || mine.has(r.id)).map(r => mine.get(r.id) || r);
    mine.forEach((r, id) => { if (!fresh.some(x => x.id === id)) out.push(r); });
    return out;
  }
  const cacheSet = (k, v) => { try { localStorage['c:' + k] = JSON.stringify(v); } catch {} };
  const cacheBoot = j => cacheSet('boot', { ...j, prefs: undefined, permsV: undefined }); // permsV 가 없으면 지난번 값 → 권한 표는 새 값이 올 때까지 열지 않는다(옛 표를 저장해 덮어쓰는 일 방지)
  function applyBoot(j) {
    const permsWas = state.permsV;
    setHolidays(j.holidays); state.tags = Object.fromEntries((j.tags || []).map(t => [t.tag, t])); state.deletedTags = j.deletedTags || []; state.leaves = j.leaves || [];
    document.querySelectorAll('[data-team="check"]').forEach(b => { b.hidden = j.me === DIRECTOR_WHO; });
    state.dir = { tasks: j.tasks || [], me: j.me || '', ok: true }; state.nudge = j.nudgeText || (j.marketer === false ? false : null); state.customCards = j.cards || {}; state.sv = j.sv || ''; state.revOnly = !!j.revenueOnly; document.documentElement.classList.toggle('rev-only', state.revOnly); state.perms = j.perms || {}; state.permsV = j.permsV; state.permsRo = j.permsRo || state.permsRo || {}; state.staff = j.staff || []; state.marketer = !!j.marketer; state.members = (j.members?.length ? j.members : null) || C.PEOPLE.filter(p => p.name !== C.DEFAULT_PERSON || !j.admin).map(p => p.name).filter(n => n !== j.me); if (!state.members.includes(DIRECTOR_WHO) && j.admin) state.members.push(DIRECTOR_WHO); applyIdentity(j);
    if (state.permsV && !permsWas) { const b = document.querySelector('#settingsHub .pm-box'); if (b) permMatrix(b); }
  }
  // 접속한 사람의 권한. 일반 유저 모드면 ModeKit.as 가 일반 마케터 권한으로 바꿔 준 값을 쓰므로, 화면은 state.admin·can()·canEdit() 만 보면 된다
  function applyIdentity(raw) {
    applyIdentity.raw = raw; ModeKit.setAdmin(raw.admin, raw.me); const j = ModeKit.as(raw);
    state.admin = !!j.admin; state.inventory = j.inventory || { read: false, edit: false }; state.leavePerms = Array.isArray(j.leavePerms) ? j.leavePerms : null; state.selfLeave = j.selfLeave === true; state.deny = j.deny || []; state.ro = j.ro || []; state.offboard = !!j.offboard; normalizeLeaves();
    applyPerms(); applyMemo(); if (can('stock')) window.StockHub?.refresh(); document.querySelector('.gear').hidden = !state.admin && !state.leavePerms; if (state.admin) window.Signups?.watch(); document.documentElement.classList.toggle('is-admin', state.admin); window.dispatchEvent(new Event('adminchange')); // 설정·관리자 공지는 관리자(미스타전)만
  }
  // 권한·휴일 등은 창으로 돌아올 때(5분마다 최대 1번) 다시 받아 새로고침 없이 반영
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' || Date.now() - (boot.at || 0) < 3e5) return; boot.at = Date.now(); api.get({ action: 'boot' }).then(j => whenIdle('boot', () => { applyBoot(j); cacheBoot(j); })).catch(() => {}); });
  async function boot() { // 휴일·태그·연차·원장님 숙제·내 이름을 한 번에
    const fresh = document.documentElement.classList.contains('entering'), c = fresh ? null : cacheGet('boot'); if (c) applyBoot(c); else document.documentElement.classList.add('booting'); // 권한을 받기 전엔 메뉴를 숨겨 두어 보였다 사라지는 깜빡임을 막는다
    setTimeout(() => document.documentElement.classList.remove('booting', 'entering'), 20000);
    try { const j = await api.get({ action: 'boot' }, 20000); boot.at = Date.now(); applyBoot(j); cacheBoot(j); if ('prefs' in j && syncPrefs(j.prefs)) return; }
    catch { if (!c) await api.get({ action: 'holidays' }).then(j => setHolidays(j.holidays)).catch(() => {}); loadDirector(); loadTags(); loadLeaves(); } // 옛 서버
    document.documentElement.classList.remove('booting', 'entering'); // 로그인 직후: 데이터가 준비될 때까지 로고 화면에서 대기
    paintDirBadge(); if (!loadDirector.checked) { loadDirector.checked = true; bossCheck(); } loadNotifs(); if (!loadMyDay.started) { loadMyDay.started = true; loadMyDay(); }
    const mine = C.PEOPLE.find(p => p.name === state.dir.me && !p.director); // 접속한 사람의 일일보고를 먼저
    if (mine && !boot.moved && state.person !== mine.name && !isDirector()) { boot.moved = true; state.person = mine.name; state.rows = []; state.sel = null; renderPeople(); load(); }
    if (state.view === 'home') renderHome(); if (state.view === 'team') renderTeam();
    if (state.notices && state.view === 'notice') paintNotices();
    if (state.notices && state.view === 'clinic') renderClinic();
  }
  // 화면 개인 설정을 접속 계정에 저장(서버): 기기(윈도우·맥)를 오가도 같은 설정. 서버가 비어 있으면 윈도우 PC 설정을 먼저 올림
  const PREF_SKIP = /^(accessCode|revenueKey|revenueAdminKey|rvLast|viewMode)$|^c:|^profile@@|^prefs@@|^nt-read:/;
  const prefSnap = () => { const o = {}; try { Object.keys(localStorage).filter(k => !PREF_SKIP.test(k)).sort().forEach(k => { o[k] = localStorage[k]; }); } catch {} return o; };
  const prefSig = o => { let h = 5381; const t = JSON.stringify(o); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(36); };
  const prefMeta = () => { try { return JSON.parse(localStorage['prefs@@sync'] || '{}'); } catch { return {}; } };
  const prefDevice = () => /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? 'Mac' : /Win/i.test(navigator.platform || navigator.userAgent) ? 'Windows' : 'Other';
  let prefReady = false;
  function prefUpload() {
    const data = prefSnap(), sig = prefSig(data), at = new Date().toISOString();
    return api.post({ action: 'prefsSave', data, at, device: prefDevice() }).then(() => { try { localStorage['prefs@@sync'] = JSON.stringify({ at, sig }); } catch {} }).catch(() => {});
  }
  function syncPrefs(sp) { // true = 설정을 바꿔 끼워서 새로고침함
    const meta = prefMeta(), local = prefSnap();
    if (sp && sp.data && (!meta.at || sp.at > meta.at)) { // 다른 기기에서 저장한 설정이 더 새것 → 받아서 적용
      const sig = prefSig(sp.data);
      if (sig !== prefSig(local)) {
        try { Object.keys(local).forEach(k => { if (!(k in sp.data)) localStorage.removeItem(k); }); Object.entries(sp.data).forEach(([k, v]) => { localStorage[k] = v; }); localStorage['prefs@@sync'] = JSON.stringify({ at: sp.at, sig }); } catch {}
        if (!sessionStorage.prefsReloaded) { sessionStorage.prefsReloaded = '1'; location.reload(); return true; }
      } else try { localStorage['prefs@@sync'] = JSON.stringify({ at: sp.at, sig }); } catch {}
    } else if (!sp) { if (prefDevice() !== 'Mac') prefUpload(); } // 처음: 윈도우 PC 설정을 계정 설정으로(맥은 기다림)
    else if (prefSig(local) !== meta.sig) prefUpload(); // 이 기기에서 바꾼 게 있으면 올림
    prefReady = true; return false;
  }
  // 바뀐 설정은 20초마다·창을 떠날 때 올림
  setInterval(() => { if (prefReady && prefSig(prefSnap()) !== prefMeta().sig) prefUpload(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (document.hidden && prefReady && prefSig(prefSnap()) !== prefMeta().sig) prefUpload(); });
  async function load() {
    if (!state.holidays) { state.holidays = {}; if (!cacheGet('boot')) $('report').innerHTML = '<div class="empty-note">서버에 연결하는 중… <small>(배포 직후에는 잠깐 느릴 수 있어요)</small></div>'; await boot(); }
    if (state.revOnly) return; // 매출표 전용 계정은 보고서 데이터를 부르지 않음
    state.dates = workDates(C.DAYS); state.sel = state.sel || state.dates[state.dates.length - 1];
    renderPeople(); loadShared();
    $('sheetLink').href = `https://docs.google.com/spreadsheets/d/${personInfo().sheet}/edit`;
    if (false) { // 옛 서버(v1) 확인은 더 이상 필요 없음
      state.rows = []; renderDatestrip(); $('timeline').innerHTML = '';
      $('report').innerHTML = `<div class="empty-note"><b>${esc(disp(state.person))}</b>님 시트는 연결됐지만 Apps Script가 옛 버전입니다.<br><small>apps-script/Code.gs 를 붙여넣고 새 버전으로 재배포하면 열립니다.</small></div>`;
      return;
    }
    if (!personInfo().sheet) { // 시트 미연결: 다른 사람 데이터를 실수로 보여주지 않도록 요청 자체를 안 보낸다
      state.rows = []; renderDatestrip(); $('timeline').innerHTML = '';
      $('report').innerHTML = `<div class="empty-note"><b>${esc(disp(state.person))}</b>님 일일보고 시트가 아직 연결되지 않았습니다.<br><small>공유 시트 링크를 전달해 주시면 연결됩니다.</small></div>`;
      return;
    }
    const asked = state.person;
    const ck = rowsKey(), cached = cacheGet(ck), t0 = Date.now();
    if (cached) { state.rows = cached; render(); } else $('report').innerHTML = SKEL(6);
    try { const rows = mergeFresh((await api.get({ from: state.dates[0], to: state.dates[state.dates.length - 1] })).rows, t0); if (asked !== state.person || ck !== rowsKey()) return;
      cacheSet(ck, rows); if (cached && JSON.stringify(cached) === JSON.stringify(rows)) { afterLoad(asked); return; } state.rows = rows; }
    catch (e) { $('report').innerHTML = `<div class="empty-note">데이터를 불러오지 못했습니다.<br><small>${esc(e.message)}</small><br><small>config.js 의 API_URL 과 Apps Script 배포(액세스: 모든 사용자)를 확인하세요.</small></div>`; return; }
    render(); afterLoad(asked);
  }
  function loadCalendar() { // 이번 주 발행용 콘텐츠 캘린더 (실패 이유를 카드에 보여주고 다시 시도 가능)
    if (loadCalendar.busy) return; loadCalendar.busy = true;
    if (!state.calendar) { const c = cacheGet('calendar'); if (c) { try { state.calendar = parseCalendar(c); renderReport(); } catch {} } } // 지난번 캘린더를 먼저
    api.get({ action: 'calendar' }).then(j => { if (!j.grid) throw new Error(j.error || '빈 응답'); state.calendar = parseCalendar(j.grid); cacheSet('calendar', j.grid); loadCalendar.err = ''; })
      .catch(e => { loadCalendar.err = e.message || '알 수 없는 오류'; }).finally(() => { loadCalendar.busy = false; whenIdle('report', renderReport); });
  }
  function afterLoad(asked) {
    const today = todayKst(); // 00:05 트리거가 못 돌았을 때 보완 생성 (서버가 멱등 처리)
    if (!state.dayAnchor && isWorkday(today) && !state.rows.some(r => r.date === today)) api.post({ action: 'generate', date: today }).then(j => { if (j.rows?.length && asked === state.person) { state.rows.push(...j.rows); render(); } }).catch(() => {});
    const rp = cacheGet('reelsPlan'); if (rp && !state.reelPlan.length) { state.reelPlan = rp; renderReport(); }
    api.get({ action: 'reelsPlan' }).then(j => { state.reelPlan = j.items || []; cacheSet('reelsPlan', state.reelPlan); if (asked === state.person) whenIdle('report', renderReport); }).catch(() => {});
    if (state.person === C.REELS_OWNER && !isDirector()) api.get({ who: DIRECTOR_WHO, from: today, to: today }).then(j => { // 원장님 영상 숙제 ↔ 릴스 업무
      state.dirHw = hwByPlan(j.rows); if (asked === state.person) whenIdle('report', renderReport); }).catch(() => {});
    loadContentLinks();
    loadCalendar();
    // 체험단·리얼모델 예약 → 오늘 변동업무(진행 중). 밤 00:05 자동 생성이 못 돌았을 때를 위해 하루 한 번 확인
    if (asked === C.DEFAULT_PERSON && state.dir.me === C.DEFAULT_PERSON && afterLoad.trial !== today) { afterLoad.trial = today;
      api.post({ action: 'trialSync', date: today }).then(j => { if (j.added?.length && asked === state.person) { state.rows.push(...j.added); render(); const nt = j.added.filter(r => r.section === '타임라인').length; toast(`체험단 예약 ${j.added.length - nt}건을 변동업무에${nt ? `, ${nt}건을 타임라인에` : ''} 넣었습니다`); } loadNotifs(); }).catch(() => {}); }
  }
  /* ---------- 원장님 숙제 (마케터 → 원장님) ---------- */
  const DIR_ST = { pending: '대기', approved: '승인', rejected: '거절', done: '완료' };
  const DIRECTOR = '원장님';
  const dirSeen = () => { try { return localStorage.dirSeen || ''; } catch { return ''; } };
  // 알림: 내가 쓴 숙제가 마지막으로 본 뒤 승인·거절되면 메뉴에 숫자 배지
  const dirNews = () => state.dir.tasks.filter(t => t.author === state.dir.me && (t.status === 'approved' || t.status === 'rejected') && t.updated > dirSeen());
  function paintDirBadge() {
    const n = state.view === 'director' ? 0 : dirNews().length;
    document.querySelectorAll('.nav-badge:not(.stock-badge,.leave-badge)').forEach(b => { b.textContent = n; b.classList.toggle('hidden', !n); b.setAttribute('aria-label', `새 결과 ${n}건`); });
  }
  async function loadDirector() {
    try { const j = await api.get({ action: 'director' }); state.dir = { tasks: j.tasks || [], me: j.me || '', ok: true }; } catch { return; }
    if (!loadDirector.checked) { loadDirector.checked = true; bossCheck(); }
    if (state.view === 'director') renderDirector(); else { paintDirBadge(); if (state.view === 'home') renderHome(); }
  }
  async function saveDirector(body) {
    try { state.dir.tasks = (await api.post(body)).tasks; } catch (e) { toast(e.message); }
    renderDirector();
  }
  function renderDirector() {
    const box = $('directorHub'), { tasks, me } = state.dir, isDir = me === DIRECTOR, seen = dirSeen();
    const count = k => tasks.filter(t => t.status === k).length;
    box.innerHTML = `<div class="seg mobile-only dir-seg"><button class="active">숙제 목록</button><button data-open-sheet>원장님 워크시트</button></div><div class="dir-head"><h1>원장님 숙제</h1><p>마케터가 원장님께 드리는 숙제입니다. 누구나 쓰고 고칠 수 있고, 승인·거절은 원장님만 할 수 있습니다.</p></div>
      <div class="dir-sum">${Object.keys(DIR_ST).map(k => `<span class="dir-pill d-${k}">${DIR_ST[k]} <b>${count(k)}</b></span>`).join('')}</div>
      <form class="dir-add"><input name="text" placeholder="원장님께 드릴 숙제" aria-label="숙제 내용" maxlength="500" required><input name="due" type="date" aria-label="마감일"><button class="primary">추가</button></form>`;
    box.querySelector('[data-open-sheet]').onclick = openDirSheet;
    const head = box.querySelector('.dir-head');
    if (isDir) {
      if ('Notification' in window && Notification.permission === 'default') { const b = el('<button type="button" class="primary nag-perm">🔔 알림 켜기</button>'); b.onclick = () => Notification.requestPermission().then(() => renderDirector()); head.append(b); }
    } else if (isMarketer()) { const b = el(`<button type="button" class="nudge-btn">${esc(nudgeText().label)}</button>`); b.onclick = nudgeBoss; head.append(b); }
    box.querySelector('form').onsubmit = e => { e.preventDefault(); const f = e.target; saveDirector({ action: 'directorSave', task: { text: f.text.value, due: f.due.value } }); };
    [['pending', '대기 중'], ['approved', '승인됨'], ['done', '완료'], ['rejected', '거절됨']].forEach(([k, label]) => {
      const list = tasks.filter(t => t.status === k).sort((a, b) => (b.updated > a.updated ? 1 : -1));
      if (!list.length) return;
      const g = el(`<section class="sec dir-group"><h3>${label} <small>${list.length}</small></h3></section>`);
      list.forEach(t => {
        const fresh = t.author === me && (k === 'approved' || k === 'rejected') && t.updated > seen;
        const meta = [`작성 ${esc(disp(t.author))}`, t.created.slice(5).replace('-', '.'), t.due && `마감 ${t.due.slice(5).replace('-', '.')}`, t.decided && k !== 'pending' && `결정 ${t.decided.slice(5).replace('-', '.')}`].filter(Boolean).join(' · ');
        const acts = [isDir && k === 'pending' && ['approved', '승인'], isDir && k === 'pending' && ['rejected', '거절'], k === 'approved' && ['done', '완료'], isDir && k !== 'pending' && ['pending', '대기로']].filter(Boolean);
        const it = el(`<div class="dir-item d-${k}${fresh ? ' fresh' : ''}"><span class="dir-pill d-${k}">${DIR_ST[k]}</span>
          <div class="dir-body"><div class="dir-text" contenteditable="plaintext-only" role="textbox" aria-label="숙제 내용"></div><small>${meta}${fresh ? ' · <b>새 결과</b>' : ''}</small></div>
          <div class="dir-acts">${acts.map(([st, l]) => `<button type="button" data-st="${st}">${l}</button>`).join('')}${isDir || t.author === me ? `<button type="button" class="dir-del" aria-label="삭제">${icon('x', 14)}</button>` : ''}</div></div>`);
        const tx = it.querySelector('.dir-text'); tx.textContent = t.text;
        tx.onblur = () => { const v = tx.textContent.trim(); if (v && v !== t.text) saveDirector({ action: 'directorSave', task: { id: t.id, text: v } }); };
        it.querySelectorAll('[data-st]').forEach(b => b.onclick = () => saveDirector({ action: 'directorSave', task: { id: t.id, status: b.dataset.st } }));
        it.querySelector('.dir-del')?.addEventListener('click', async () => { if (await ask('이 숙제를 지울까요?', { ok: '삭제', danger: true })) saveDirector({ action: 'directorDelete', task: { id: t.id } }); });
        g.append(it);
      });
      box.append(g);
    });
    if (!tasks.length) box.append(el('<div class="empty-note">아직 숙제가 없습니다. 위에서 첫 숙제를 추가하세요.</div>'));
    try { localStorage.dirSeen = new Date().toISOString(); } catch {}
    paintDirBadge();
  }

  /* ---------- 단축키: N 새 업무, ? 도움말, Esc 닫기/취소 (입력 중에는 동작 안 함) ---------- */
  const typing = t => t.closest('input,textarea,select,[contenteditable]:not([contenteditable=false])');
  function openShortcuts() {
    if (document.querySelector('.keys-dlg')) return;
    const dlg = el(`<dialog class="code-dlg keys-dlg" aria-labelledby="keysTitle"><h2 id="keysTitle">단축키</h2><dl>
      <dt><kbd>Ctrl</kbd>+<kbd>S</kbd></dt><dd>지금 바로 저장 (실패한 저장 다시 보내기)</dd><dt><kbd>Ctrl</kbd>+<kbd>Z</kbd></dt><dd>방금 한 작업 되돌리기 (추가·수정·삭제·이동)</dd><dt><kbd>N</kbd></dt><dd>변동업무에 새 업무 입력</dd><dt><kbd>Enter</kbd></dt><dd>입력·수정 저장</dd><dt><kbd>Shift</kbd>+<kbd>Enter</kbd></dt><dd>업무 내용 줄바꿈</dd>
      <dt><kbd>C</kbd></dt><dd>완료 업무 접기 / 펼치기</dd><dt><kbd>Esc</kbd></dt><dd>수정 취소, 창·메뉴 닫기</dd><dt><kbd>Space</kbd></dt><dd>상태 버튼에서 다음 상태로</dd><dt><kbd>Shift</kbd>+<kbd>F10</kbd></dt><dd>상태 선택 메뉴</dd><dt><kbd>?</kbd></dt><dd>이 도움말</dd></dl>
      <button type="button" class="primary">닫기</button></dialog>`);
    dlg.querySelector('button').onclick = () => dlg.close(); dlg.onclose = () => dlg.remove();
    document.body.append(dlg); dlg.showModal();
  }
  document.addEventListener('keydown', e => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('dialog[open]')) return;
    if (e.key === '?') { e.preventDefault(); openShortcuts(); }
    if ((e.key === 'c' || e.key === 'C' || e.key === 'ㅊ') && !e.shiftKey) { e.preventDefault(); $('btnCollapse').click(); toast(state.collapse ? '완료 업무를 접었습니다 (C)' : '완료 업무를 펼쳤습니다 (C)'); }
    if ((e.key === 'n' || e.key === 'N' || e.key === 'ㅜ') && state.view === 'daily') {
      const i = document.querySelector('#sec-변동업무 .add input') || document.querySelector('#report .add input');
      if (i) { e.preventDefault(); i.scrollIntoView({ block: 'center' }); i.focus(); }
    }
    if (e.key === 'Escape') closeEditor();
  });

  /* ---------- 여러 업무 선택: 행의 빈 곳을 마우스로 끌어 범위 선택, Shift·Ctrl 클릭, Delete/Backspace 로 삭제 ---------- */
  const selRows = () => [...document.querySelectorAll('#sharedtasks .row[data-id], #report .row[data-id]')];
  const paintSel = () => selRows().forEach(n => n.classList.toggle('selected', state.selected.has(n.dataset.id)));
  const rowById = id => state.rows.find(r => r.id === id) || state.shared.find(r => r.id === id);
  // 다른 행으로 끌고 넘어가는 순간부터 행 범위 선택(글자 선택은 해제). 행 빈 곳 클릭은 한 행 선택.
  let selAnchor = null, selPending = false;
  document.addEventListener('pointerdown', e => {
    const row = e.target.closest('#report .row[data-id], #sharedtasks .row[data-id]');
    if (!row) { if (!e.target.closest('.st-menu,#appToast') && state.selected.size) { state.selected.clear(); paintSel(); } return; }
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button,input,.drag')) return;
    const id = row.dataset.id, all = selRows().map(n => n.dataset.id), onText = !!e.target.closest('.tx');
    if (e.shiftKey && selAnchor) { e.preventDefault(); const [a, b] = [all.indexOf(selAnchor), all.indexOf(id)].sort((x, y) => x - y); state.selected = new Set(all.slice(a, b + 1)); }
    else if (e.ctrlKey || e.metaKey) { e.preventDefault(); state.selected.has(id) ? state.selected.delete(id) : state.selected.add(id); selAnchor = id; }
    else { selAnchor = id; selPending = true; state.selected = onText ? new Set() : new Set([id]); }
    paintSel();
  });
  document.addEventListener('pointermove', e => {
    if (!selPending) return;
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest('#report .row[data-id], #sharedtasks .row[data-id]');
    if (!row || (row.dataset.id === selAnchor && !state.selected.size)) return;
    getSelection().removeAllRanges(); if (document.activeElement?.classList.contains('tx')) document.activeElement.blur();
    document.body.classList.add('row-selecting');
    const all = selRows().map(n => n.dataset.id), [a, b] = [all.indexOf(selAnchor), all.indexOf(row.dataset.id)].sort((x, y) => x - y);
    state.selected = new Set(all.slice(a, b + 1)); paintSel();
  });
  addEventListener('pointerup', () => { selPending = false; document.body.classList.remove('row-selecting'); });
  document.addEventListener('keydown', e => {
    if (!state.selected.size || typing(e.target) || document.querySelector('dialog[open]')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteRows([...state.selected].map(rowById).filter(Boolean)); render(); }
    if (e.key === 'Escape') { state.selected.clear(); paintSel(); }
  });

  /* ---------- 휴지통 ---------- */
  async function openTrash() {
    const dlg = el(`<dialog class="code-dlg trash-dlg" aria-labelledby="trTitle"><h2 id="trTitle">휴지통</h2><p>지운 업무는 14일 동안 보관됩니다. 복원할 항목을 고르세요.</p><div class="tr-list">불러오는 중…</div>
      <div class="tr-acts"><button type="button" class="tr-close">닫기</button><button type="button" class="primary tr-restore" disabled>복원</button></div></dialog>`);
    const list = dlg.querySelector('.tr-list'), btn = dlg.querySelector('.tr-restore');
    dlg.querySelector('.tr-close').onclick = () => dlg.close(); dlg.onclose = () => dlg.remove();
    document.body.append(dlg); dlg.showModal();
    let rows = [];
    try { rows = (await api.get({ action: 'trash' })).rows.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)); } catch (e) { list.textContent = '불러오지 못했습니다: ' + e.message; return; }
    list.innerHTML = rows.length ? rows.map((r, i) => `<label class="tr-item"><input type="checkbox" data-i="${i}"><span><b>${esc(r.text) || '(내용 없음)'}</b><small>${esc(disp(r.who))} · ${esc(r.section)} · ${r.date.slice(5).replace('-', '.')} 업무 · ${new Date(r.deletedAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} 삭제</small></span></label>`).join('') : '<p class="tr-empty">휴지통이 비어 있습니다.</p>';
    list.onchange = () => { btn.disabled = !list.querySelector(':checked'); };
    btn.onclick = async () => {
      const keys = [...list.querySelectorAll(':checked')].map(c => rows[c.dataset.i].deletedAt + '|' + rows[c.dataset.i].id);
      btn.disabled = true;
      try { const j = await api.post({ action: 'trashRestore', keys }); toast(`${j.restored}개 복원했습니다`); dlg.close(); load(); loadShared(); } catch (e) { toast(e.message); btn.disabled = false; }
    };
  }
  $('btnTrash').onclick = openTrash;


  /* ---------- 태그: 'Figo)' 처럼 직접 쓰는 방식은 그대로, 색·표시 이름·설명만 공통 시트(tags 탭)에 저장 ---------- */
  const TAG_COLORS = { grey: ['#f2f4f6', '#4e5968'], blue: ['#e8f3ff', '#1b64da'], green: ['#e6f6ee', '#0a7a4a'], red: ['#fff0f0', '#c92a2a'], orange: ['#fff3e6', '#b35300'], purple: ['#f0ebff', '#5b3cc4'], pink: ['#ffeef6', '#b0236a'], teal: ['#e5f7f6', '#0b7470'] };
  const tagStyle = t => { const c = TAG_COLORS[state.tags[t]?.color]; return c ? `background:${c[0]};color:${c[1]}` : ''; };
  const tagLabel = t => state.tags[t]?.label || t;
  async function loadTags() { try { const j = await api.get({ action: 'tags' }); state.tags = Object.fromEntries((j.tags || []).map(t => [t.tag, t])); render(); } catch {} }

  /* ---------- 팀 데이터(3명의 하루치): 홈 요약과 업무 체크 페이지가 같이 씀 ---------- */
  const marketers = () => C.PEOPLE.filter(p => !p.director && p.sheet);
  async function loadTeam(d) {
    const ck = 'team:' + d, c = cacheGet(ck); if (c && state.team?.date !== d) { state.team = c; if (state.view === 'team') renderTeam(); } // 지난번 내용을 먼저
    const ms = marketers(), res = await api.many(ms.map(p => ({ who: p.name, from: d, to: d })));
    state.team = { date: d, ...Object.fromEntries(ms.map((p, i) => [p.name, res[i]?.rows || null])) }; if (ms.every(p => state.team[p.name])) cacheSet(ck, state.team); return state.team;
  }
  const FIXED = ['데일리고정', '주간고정'], FLEX = ['배치예정', '변동업무', '팔로업'];

  /* ---------- 홈: 음각 로고 + 오늘 요약 ---------- */
  // 외부 미팅: 공용·원장님 캘린더에서 '외부' 표시한 일정 중 앞으로 14일. 5분마다 새로 받음
  async function loadExtMeets() {
    if (state.ext && Date.now() - state.ext.at < 3e5) return;
    const from = todayKst(), to = shiftDate(from, 14);
    if (!state.ext) { const c = cacheGet('ext'); if (c) state.ext = { at: 0, rows: c }; } // 지난번 내용을 먼저(at 0 → 곧 새로 받음)
    const res = await api.many([SHARED, DIRECTOR_WHO].map(who => ({ who, from, to })));
    const lists = [SHARED, DIRECTOR_WHO].map((who, i) => (res[i]?.rows || []).filter(r => ['일정', '원장님일정'].includes(r.section) && isExt(r) && r.start && !isDone(r)).map(r => ({ ...r, _who: who })));
    state.ext = { at: Date.now(), rows: lists.flat() }; if (!res.some(x => x?.error)) cacheSet('ext', state.ext.rows);
  }
  const kstMs = (d, t) => Date.parse(`${d}T${t}:00+09:00`);
  function paintExt(box) {
    const host = box.querySelector('.ext-meet'); if (!host) return;
    const now = Date.now(), list = (state.ext?.rows || []).map(r => ({ r, s: kstMs(r.date, r.start), e: kstMs(r.date, r.end || r.start) || kstMs(r.date, r.start) + 36e5 })).filter(x => x.e > now).sort((a, b) => a.s - b.s);
    if (!list.length) { host.innerHTML = `<p class="ext-none">${state.ext ? '앞으로 2주간 예정된 외부 미팅이 없습니다' : '<span class="skel skel-ext"></span>'}</p>`; return; } // 받기 전엔 '없음'으로 보였다가 뒤집히지 않게
    const { r, s, e } = list[0], left = s - now, live = left <= 0;
    const mins = Math.max(0, Math.ceil(left / 6e4)), dd = Math.floor(mins / 1440), hh = Math.floor(mins % 1440 / 60), mm = mins % 60;
    const txt = live ? '진행 중' : dd ? `${dd}일 ${hh}시간 남음` : hh ? `${hh}시간 ${mm}분 남음` : `${mm}분 남음`;
    const pct = live ? 100 : Math.max(2, Math.min(100, 100 - left / (24 * 36e5) * 100)); // 24시간 전부터 차오름
    const tone = live ? 'live' : left <= 30 * 6e4 ? 'soon' : left <= 2 * 36e5 ? 'near' : '';
    host.className = 'ext-meet ' + tone;
    host.innerHTML = `<div class="ext-top"><span class="ext-label">다음 외부 미팅</span><b class="ext-left">${txt}</b></div>
      <p class="ext-title">${esc(r.text)}</p><p class="ext-when">${fmtDate(r.date)} ${esc(r.start)}${r.end ? '–' + esc(r.end) : ''}${r._who === DIRECTOR_WHO ? ' · 원장님 캘린더' : ''}</p>
      <div class="ext-track" role="progressbar" aria-label="외부 미팅까지 남은 시간" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span style="width:${pct}%"></span></div>
      ${list.length > 1 ? `<ul class="ext-more">${list.slice(1, 4).map(x => `<li>${esc(x.r.date.slice(5).replace('-', '/'))} ${esc(x.r.start)} · ${esc(x.r.text)}</li>`).join('')}</ul>` : ''}`;
  }
  function renderHome() {
    const box = $('homeHub'), dir = state.dir.tasks, cnt = k => state.dir.ok ? dir.filter(x => x.status === k).length : '<span class="skel skel-num"></span>';
    // 가운데: 파란 자명종 + 초 단위로 흐르는 시계 (마케터는 그 아래 큰 재촉 버튼)
    box.innerHTML = `<h1 class="sr-only">마케팅 대시보드</h1>
      <section class="ext-meet" aria-live="polite">${state.ext ? '' : '<p class="ext-none"><span class="skel skel-ext"></span></p>'}</section>
      <div class="home-cards"><div class="home-logo" aria-hidden="true"><span class="deboss"></span></div>
        ${can('director') ? '' : '<!--'}<section class="home-card"><h2>원장님 숙제</h2><dl class="home-nums"><div><dt>대기</dt><dd>${cnt('pending')}</dd></div><div><dt>승인</dt><dd>${cnt('approved')}</dd></div><div><dt>완료</dt><dd>${cnt('done')}</dd></div></dl><button type="button" class="home-go" data-go="sheet">원장님 워크시트 열기</button></section>${can('director') ? '' : '-->'}
        <section class="home-card"><h2>바로가기</h2><nav class="home-links" aria-label="바로가기"><button type="button" data-go="clinic"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 9l7-6 7 6v8H3z"/><path d="M8 17v-5h4v5"/></svg><span>아르스킨 대시보드</span><i aria-hidden="true">›</i></button><button type="button" data-go="daily"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6h12M4 10h12M4 14h8"/></svg><span>일간보고서</span><i aria-hidden="true">›</i></button><button type="button" data-go="calendar"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M3 8h14M7 2v4M13 2v4"/></svg><span>콘텐츠 스튜디오</span><i aria-hidden="true">›</i></button><button type="button" data-go="sheet"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="3" width="12" height="15" rx="2"/><path d="M7 8h6M7 11h6M7 14h3"/></svg><span>원장님 워크시트</span><i aria-hidden="true">›</i></button><button type="button" data-go="team"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="7" cy="8" r="3"/><circle cx="14" cy="9" r="2.5"/><path d="M2 17c0-3 2.5-5 5-5s5 2 5 5M12 16c.3-2 1.6-3.5 3.5-3.5S18 14 18 16"/></svg><span>마케팅 공용</span><i aria-hidden="true">›</i></button><button type="button" data-go="hospital"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M3 8h14M7 2v4M13 2v4"/></svg><span>연월차 캘린더</span><i aria-hidden="true">›</i></button><button type="button" data-go="notice"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 8v4l9 4V4z"/><path d="M13 7h1.5a2.5 2.5 0 0 1 0 5H13"/></svg><span>원내 공지</span><i aria-hidden="true">›</i></button><button type="button" data-go="trial"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4h12v12H4z"/><path d="M4 8h12M8 8v8"/></svg><span>체험단</span><i aria-hidden="true">›</i></button></nav></section>
      </div>
      <section class="clock-hero" aria-label="현재 시각">
        <svg class="aclock" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="94" class="ac-face"/><line x1="100" y1="14" x2="100" y2="30" transform="rotate(0 100 100)" class="tk-major"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(30 100 100)" class="tk"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(60 100 100)" class="tk"/><line x1="100" y1="14" x2="100" y2="30" transform="rotate(90 100 100)" class="tk-major"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(120 100 100)" class="tk"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(150 100 100)" class="tk"/><line x1="100" y1="14" x2="100" y2="30" transform="rotate(180 100 100)" class="tk-major"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(210 100 100)" class="tk"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(240 100 100)" class="tk"/><line x1="100" y1="14" x2="100" y2="30" transform="rotate(270 100 100)" class="tk-major"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(300 100 100)" class="tk"/><line x1="100" y1="17" x2="100" y2="24" transform="rotate(330 100 100)" class="tk"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(6 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(12 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(18 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(24 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(36 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(42 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(48 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(54 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(66 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(72 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(78 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(84 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(96 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(102 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(108 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(114 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(126 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(132 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(138 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(144 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(156 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(162 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(168 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(174 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(186 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(192 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(198 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(204 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(216 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(222 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(228 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(234 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(246 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(252 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(258 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(264 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(276 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(282 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(288 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(294 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(306 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(312 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(318 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(324 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(336 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(342 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(348 100 100)" class="tk-min"/><line x1="100" y1="14" x2="100" y2="17" transform="rotate(354 100 100)" class="tk-min"/>
          <g class="ac-h"><line x1="100" y1="108" x2="100" y2="56"/></g>
          <g class="ac-m"><line x1="100" y1="112" x2="100" y2="34"/></g>
          <g class="ac-s"><line x1="100" y1="122" x2="100" y2="26"/><circle cx="100" cy="100" r="4.5"/></g>
          <circle cx="100" cy="100" r="2" class="ac-pin"/>
        </svg>
        <p class="clock-date"></p>
        <p class="clock-time" aria-live="off"></p>
        ${isMarketer() ? `<button type="button" class="nudge-hero" data-nudge>${esc(nudgeText().label)}</button><p class="nudge-sub">원장님 창에 바로 경고가 뜹니다 · <button type="button" class="nudge-edit" data-nudge-edit>문구 수정</button></p>` : ''}
      </section>`;
    box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => b.dataset.go === 'sheet' ? openDirSheet() : setView(b.dataset.go)); applyPerms(); // 다시 그린 바로가기에도 권한 반영
    box.querySelector('[data-nudge]')?.addEventListener('click', nudgeBoss); box.querySelector('[data-nudge-edit]')?.addEventListener('click', editNudge);
    { const k = new Date(Date.now() + 9 * 36e5), sec = k.getUTCSeconds() + k.getUTCMilliseconds() / 1000, min = k.getUTCMinutes() * 60 + sec, hr = (k.getUTCHours() % 12) * 3600 + min;
      [['.ac-s', sec], ['.ac-m', min], ['.ac-h', hr]].forEach(([c, t]) => box.querySelector(c).style.animationDelay = `-${t}s`); }
    loadExtMeets().then(() => paintExt(box));
    const tick = () => {
      if (!box.isConnected || state.view !== 'home') return clearInterval(renderHome.t);
      const k = new Date(Date.now() + 9 * 36e5), h = k.getUTCHours(), m = k.getUTCMinutes(), sec = k.getUTCSeconds(), p2 = n => String(n).padStart(2, '0');
      box.querySelector('.clock-date').textContent = fmtDate(k.toISOString().slice(0, 10));
      if (sec % 30 === 0) { paintExt(box); if (Date.now() - (state.ext?.at || 0) > 3e5) loadExtMeets().then(() => paintExt(box)); }
      box.querySelector('.clock-time').innerHTML = `${p2(h)}:${p2(m)}<b>:${p2(sec)}</b>`;

    };
    clearInterval(renderHome.t); tick(); renderHome.t = setInterval(tick, 1000);
    const who = disp(state.dir.me || ''), lo = el(`<div class="home-logout"><span>${who ? `<b>${esc(who)}</b>님 접속 중 <button type="button" class="home-alias" title="화면에 보이는 내 이름(별칭)을 바꿔요">별칭 바꾸기</button><button type="button" class="home-alias home-glink" title="구글 계정으로 로그인할 수 있게 연결해요">구글 연동</button>` : '접속 중'}</span><button type="button" class="home-help">공지 · 사용법 · 건의<i class="help-dot" hidden></i></button><button type="button" class="home-out">로그아웃</button></div>`);
    lo.querySelector('.home-out').onclick = logout; lo.querySelector('.home-alias:not(.home-glink)')?.addEventListener('click', editAlias); lo.querySelector('.home-glink')?.addEventListener('click', () => window.Login?.linkDialog()); lo.querySelector('.home-help').onclick = () => window.HelpHub?.open(); box.append(lo); window.HelpHub?.markDots();
  }
  // 마이페이지: 내 정보 · 연월차 요약 · 개인 설정을 한 곳에
  function renderMe() {
    const box = $('meHub'), me = state.dir.me || '', p = staffOf(me), st = (state.staff || []).find(x => x.name === me) || {}, today = todayKst(), y = today.slice(0, 4);
    const w = l => /반차/.test(l.kind || '') ? 0.5 : /연차|월차/.test(l.kind || '') ? 1 : 0, mine = (state.leaves || []).filter(l => l.who === me && l.date.startsWith(y));
    const used = mine.filter(l => l.date <= today).reduce((a, l) => a + w(l), 0), up = mine.filter(l => l.date > today), on = memoOn();
    const role = state.offboard ? '관리자' : state.marketer ? '마케팅' : (p.team || st.team || '직원');
    const set = [['alias', '별칭 바꾸기', '대시보드에 보이는 이름'], ['google', '구글 연동', '구글 계정으로 바로 로그인'], ['bell', '알림 · 업무 요청', '받은 알림 모아 보기'], ['memo', '메모 · 회의록 메뉴', on ? '켜짐 · 누르면 숨겨요' : '꺼짐 · 누르면 보여요'], ['help', '공지 · 사용법 · 건의', '도움말과 건의함'], ['logout', '로그아웃', '이 기기에서 나가기']];
    box.innerHTML = `<header class="lv-head"><div><h1>마이페이지</h1><p>내 정보와 개인 설정</p></div></header>
      <section class="lv-panel lv-me" style="--pc:${esc(p.color || '#8b95a1')}"><div class="lvm-top"><i class="lv-dot"></i><div><h2>${esc(p.label || me)}${p.label && p.label !== me ? ` <small>(${esc(me)})</small>` : ''} <em class="mp-role">${esc(role)}</em></h2><p class="muted">${esc(p.team || st.team || '')}${st.hired ? ` · 입사 ${esc(st.hired.replace(/-/g, '. '))}` : ''}</p></div></div>
        <dl class="lvm-nums mp-nums"><div><dt>${+y}년 사용</dt><dd>${used}<small>일</small></dd></div><div><dt>예정</dt><dd>${up.reduce((a, l) => a + w(l), 0)}<small>일</small></dd></div><div><dt>다음 휴가</dt><dd class="mp-next">${up[0] ? `${+up[0].date.slice(5, 7)}/${+up[0].date.slice(8)} <small>${esc(up[0].kind)}</small>` : '<small>없음</small>'}</dd></div></dl>
        <button type="button" class="lvm-go" data-go="hospital"><b>연월차 캘린더</b><small>내 연월차 등록 · 잔여 확인</small><i aria-hidden="true">›</i></button></section>
      <section class="lv-panel lv-me"><h3 class="lvm-h">개인 설정</h3><div class="lvm-set">${set.map(([k, t, d]) => `<button type="button" data-set="${k}"${k === 'memo' ? ` aria-pressed="${on}"` : ''}><b>${t}</b><small>${d}</small></button>`).join('')}</div></section>`;
    box.querySelector('[data-go]').onclick = () => setView('hospital');
    box.querySelector('.lvm-set').onclick = e => { const k = e.target.closest('[data-set]')?.dataset.set; if (k === 'alias') editAlias(); if (k === 'google') window.Login?.linkDialog?.(); if (k === 'logout') logout(); if (k === 'help') window.HelpHub?.open(); if (k === 'bell') $('bellBtn').click(); if (k === 'memo') { try { localStorage.memoMenu = memoOn() ? '0' : '1'; } catch {} applyMemo(); renderMe(); } };
  }
  // 내 별칭: 본명(계정 이름)은 그대로, 화면에 보이는 이름만 본인이 바꾼다
  function editAlias() {
    const me = state.dir.me, cur = (state.staff || []).find(x => x.name === me)?.alias || '';
    const dlg = el(`<dialog class="code-dlg" aria-labelledby="alT"><form method="dialog"><h2 id="alT">내 별칭</h2><p>본명은 <b>${esc(me)}</b> 그대로 두고, 대시보드에 보이는 이름만 바꿔요. 비우면 본명으로 보여요.</p><input name="alias" maxlength="20" value="${esc(cur)}" placeholder="예: 미스타전" aria-label="별칭"><div class="tr-acts"><button type="button" class="al-x">취소</button><button class="primary">저장</button></div></form></dialog>`);
    document.body.append(dlg); dlg.showModal(); dlg.onclose = () => dlg.remove(); dlg.querySelector('.al-x').onclick = () => dlg.close();
    dlg.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = dlg.querySelector('.primary'); b.disabled = true;
      try { state.staff = (await api.post({ action: 'myAlias', alias: dlg.querySelector('input').value })).staff || state.staff; toast('별칭을 바꿨어요'); dlg.close(); renderHome(); } catch (err) { toast(err.message); b.disabled = false; } };
  }
  // 로그아웃: 이 기기에 저장된 접속 코드와 개인 데이터(매출 비밀번호·매출 캐시·메모 위치)를 지우고 코드 입력부터 다시
  function logout() {
    if (!confirm('로그아웃할까요? 다시 쓰려면 접속 코드를 입력해야 해요.')) return;
    window.MemoHub?.leave?.();
    try { ['accessCode', 'revenueKey', 'rvLast'].forEach(k => localStorage.removeItem(k)); } catch {} // 화면 설정은 계정별 보관(profile.js)이라 지우지 않음
    location.reload();
  }


  /* ---------- 마케팅 공용: 업무 체크(3명 고정·변동) / 태그 관리 ---------- */
  function renderTeam() {
    if (isBoss() && (state.teamPage || 'check') === 'check') state.teamPage = 'tags'; // 원장님은 팀 업무 체크 접근 불가
    { const ok = ['check'].filter(k => can('team:' + k) && !(k === 'check' && isBoss())); if (!ok.includes(state.teamPage || 'check')) state.teamPage = ok[0]; if (!ok.length) { $('teamHub').innerHTML = '<div class="empty-note">마케팅 공용에서 볼 수 있는 메뉴가 없습니다. 관리자에게 권한을 요청하세요.</div>'; return; } }
    const box = $('teamHub'), page = state.teamPage || 'check';
    box.innerHTML = `<div class="seg team-seg">${isBoss() || !can('team:check') ? '' : `<button data-tp="check" class="${page === 'check' ? 'active' : ''}">업무 체크</button>`}</div>`;
    box.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { state.teamPage = b.dataset.tp; setView('team'); });
    const d = todayKst();
    box.append(el(`<div class="dir-head"><h1>팀 업무 체크</h1><p>${fmtDate(d)} · 각자의 고정 업무와 변동 업무를 한 화면에서 확인하고 상태를 바꿀 수 있습니다.</p></div>`));
    if (state.team.date !== d) return box.append(el(SKEL(4, 'grid')));
    const grid = el('<div class="team-grid"></div>');
    marketers().forEach(p => {
      const rows = state.team[p.name];
      const col = el(`<section class="sec team-col"><h3>${esc(disp(p.name))}</h3></section>`);
      if (!rows) { col.append(el('<p class="muted">불러오지 못했습니다</p>')); grid.append(col); return; }
      [['고정 업무', FIXED], ['변동 업무', FLEX]].forEach(([label, secs]) => {
        const list = rows.filter(r => secs.includes(r.section)).sort((a, b) => isDone(a) - isDone(b));
        col.append(el(`<h4>${label} <small class="sec-count">${list.filter(isDone).length}/${list.length}</small></h4>`));
        list.forEach(r => {
          const row = el(`<div class="row${isDone(r) ? ' done' : ''}"></div>`);
          row.append(p.name === state.dir.me ? statusButton(r, code => { r.status = code; save([r], p.name); renderTeam(); }) : el(`<span class="pst" title="${esc(disp(p.name))}님만 바꿀 수 있어요">${statusIcon(statusCode(r.status))}</span>`));
          const m = r.text.match(CAT_RE), rest = m && r.text.slice(m[0].length);
          row.append(el(`<div class="tx">${rest ? `<span class="cat" data-tag="${esc(m[1])}" style="${tagStyle(m[1])}">${esc(tagLabel(m[1]))}</span> ` : ''}${esc(rest || r.text)}</div>`));
          col.append(row);
        });
      });
      grid.append(col);
    });
    box.append(grid);
  }
  // 아르스킨 캘린더: 병원 전 직원 연월차만 (마케팅 공용 캘린더 월간 보기와 같은 모양)
  // 기존 공지에 일괄 NEW를 붙이지 않는다. 작성 시각은 서버에서 KST 날짜로 내려온다.
  const NOTICE_NEW_FROM = '2026-12-09';
  const noticeReadKey = () => state.dir.me ? 'nt-read:' + encodeURIComponent(state.dir.me) : '';
  const noticeReadState = new Map();
  function readNotices(key) {
    if (!noticeReadState.has(key)) {
      let old; try { old = JSON.parse(localStorage.getItem(key)); } catch {}
      noticeReadState.set(key, new Set(Array.isArray(old) ? old.filter(id => typeof id === 'string') : []));
    }
    return noticeReadState.get(key);
  }
  function noticeNew(x) {
    const key = noticeReadKey(), day = String(x.at || '').slice(0, 10);
    return key && can('notice') && x.id && /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= NOTICE_NEW_FROM && !readNotices(key).has(x.id)
      ? `<i class="nt-new" data-nt-unread="${esc(x.id)}"><span class="nt-new-label">NEW</span></i>` : '';
  }
  function noticeRead(id) {
    const key = noticeReadKey();
    if (!key || !can('notice') || !id || readNotices(key).has(id)) return;
    const ids = readNotices(key); ids.add(id);
    try { localStorage.setItem(key, JSON.stringify([...ids])); } catch {}
    document.querySelectorAll(`[data-nt-unread="${CSS.escape(id)}"]`).forEach(b => b.remove());
  }
  // 원내 공지: 모두 보고, 작성은 관리자 6명(서버 NOTICE_WRITERS)
  async function loadNotices() { try { const j = await api.post({ action: 'notice', op: 'list' }); state.notices = j; } catch {} paintNotices(); gsItems.repaint?.(); }
  async function noticeEdit(body) { try { state.notices = await api.post({ action: 'notice', ...body }); } catch (e) { toast(e.message); } paintNotices(); }
  // 저장 확인 전에는 편집창을 다시 그리지 않아 초안이 유지된다.
  async function changeNoticeArchive(id, restore, button, box) {
    if (state.ntArchiveBusy || !state.notices?.can || !Array.isArray(state.notices.archived)) return;
    const editing = state.ntEditId === id;
    state.ntArchiveBusy = true;
    try {
      if (!restore && !await ask(editing ? '목록과 캘린더에서 숨겨져요. 저장하지 않은 수정 내용은 반영되지 않아요.' : '목록과 캘린더에서 숨겨져요. 보관함에서 다시 복원할 수 있어요.', { title: '공지를 보관할까요?', ok: '보관' })) return;
      button.disabled = true;
      const j = await api.post({ action: 'notice', op: restore ? 'restore' : 'archive', id });
      const target = restore ? j.notices : j.archived;
      if (!Array.isArray(j.archived) || !target?.some(x => x.id === id)) throw new Error('변경을 확인하지 못했어요. 다시 시도해 주세요.');
      state.notices = j;
      if (editing && state.ntEditId === id) state.ntEditId = null;
      state.ntOpen?.delete(id);
      state.ntArchiveOpen = true;
      paintNotices();
      gsItems.repaint?.();
      box.querySelector('.nt-archive > summary')?.focus({ preventScroll: true });
      toast(restore ? '공지를 복원했어요' : '공지를 보관했어요');
    } catch (e) { toast.err(e.message); }
    finally { button.disabled = false; state.ntArchiveBusy = false; }
  }
  // 공지 본문: 줄바꿈, ![설명](assets/… 또는 https://…) 이미지, | 칸 | 칸 | 표
  // 공지 사진: 본문에 ![사진](nimg:파일id) 로 들어가고, 서버(공지 사진 폴더)에서 받아 그린다. 주소는 공개 링크가 아니라 접속 코드로만 열림
  const ntImgCache = {};
  const ntImgTag = (src, alt = '', cls = 'nt-img') => src.startsWith('nimg:') ? `<img class="${cls} loading" data-nimg="${esc(src.slice(5))}" alt="${esc(alt)}">` : `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy">`;
  function ntImgs(root) {
    root?.querySelectorAll('img[data-nimg]:not([src])').forEach(img => {
      const id = img.dataset.nimg;
      (ntImgCache[id] ||= api.post({ action: 'notice', op: 'imgGet', id }).then(r => URL.createObjectURL(new Blob([Uint8Array.from(atob(r.data), c => c.charCodeAt(0))], { type: r.mime }))))
        .then(u => { img.src = u; img.classList.remove('loading'); }).catch(() => { delete ntImgCache[id]; img.classList.remove('loading'); img.alt = '사진을 불러오지 못했어요'; img.classList.add('broken'); });
    });
  }
  // 공지 쓰기·수정 폼: [사진 넣기] 버튼·붙여넣기·끌어다 놓기 → 줄여서 올리고 커서 자리에 사진 줄을 넣음
  function ntImgWire(form) {
    const ta = form.querySelector('textarea[name=body]'); if (!ta || form.dataset.img) return; form.dataset.img = '1';
    const btn = el('<button type="button" class="nt-imgbtn">사진 넣기</button>'), inp = el('<input type="file" accept="image/*" multiple hidden>');
    ta.after(btn, inp); btn.onclick = () => inp.click(); inp.onchange = () => { put([...inp.files]); inp.value = ''; };
    ta.addEventListener('paste', e => { const fs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith('image/')); if (fs.length) { e.preventDefault(); put(fs); } });
    ta.addEventListener('dragover', e => { if ([...(e.dataTransfer?.items || [])].some(i => i.kind === 'file')) e.preventDefault(); });
    ta.addEventListener('drop', e => { const fs = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('image/')); if (fs.length) { e.preventDefault(); put(fs); } });
    async function put(files) {
      const sub = form.querySelector('button.primary');
      for (const f of files) {
        if (!f.type.startsWith('image/')) { toast('사진 파일만 넣을 수 있어요'); continue; }
        const key = `![올리는 중 ${Date.now().toString(36)}]()`, at = ta.selectionStart ?? ta.value.length, v = ta.value;
        const pre = v.slice(0, at), post = v.slice(at);
        ta.value = pre + (pre && !pre.endsWith('\n') ? '\n' : '') + key + '\n' + post.replace(/^\n/, '');
        const bz = toast.busy('사진 올리는 중…'); if (sub) sub.disabled = true;
        try {
          const { blob, mime } = await UiKit.shrinkImage(f), r = await api.post({ action: 'notice', op: 'imgPut', mime, name: f.name, data: await UiKit.toB64(blob) });
          ntImgCache[r.id] = Promise.resolve(URL.createObjectURL(blob));
          ta.value = ta.value.replace(key, `![사진](nimg:${r.id})`); bz.done('사진을 넣었어요');
        } catch (e) { ta.value = ta.value.replace(key + '\n', '').replace(key, ''); bz.fail('사진 올리기 실패: ' + e.message); }
        finally { if (sub) sub.disabled = false; }
        ta.dispatchEvent(new Event('input'));
      }
    }
  }
  function ntBody(src) {
    const out = [], ls = String(src || '').split('\n'); let tb = null;
    const flush = () => { if (tb) { out.push(`<table class="nt-tb">${tb.map((r, i) => `<tr>${r.map(c => i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`).join('')}</tr>`).join('')}</table>`); tb = null; } };
    for (const l of ls) {
      const t = l.trim();
      if (/^\|.*\|$/.test(t)) { if (/^\|[\s:|-]+\|$/.test(t)) continue; (tb = tb || []).push(t.slice(1, -1).split('|').map(c => c.trim())); continue; }
      flush();
      const m = t.match(/^!\[([^\]]*)\]\(((?:assets\/|https:\/\/|nimg:)[^)\s]+)\)$/);
      out.push(m ? ntImgTag(m[2], m[1]) : esc(l) + '<br>');
    }
    flush(); return out.join('').replace(/(<br>)+$/, '');
  }
  // 원내 공지 하위 탭: 공지사항 / 수가표 / 이벤트. 이벤트는 공지사항(오른쪽 패널)과 이벤트 탭 양쪽에 보임
  const NT_TABS = [['notice', '공지사항'], ['price', '수가표'], ['event', '이벤트']];
  function renderNoticeHub() {
    if (state.ntTab == null) try { state.ntTab = localStorage.ntTab; } catch {}
    const tab = NT_TABS.some(t => t[0] === state.ntTab) ? state.ntTab : 'notice', hub = $('noticeHub');
    const body = { notice: `<section class="lv-panel nt-panel" aria-label="원내 공지"></section><div class="nt-layout"><section class="lv-panel sharedcal nt-cal" aria-label="공지 기간 캘린더"></section><aside class="lv-panel nt-ev" aria-label="이벤트"></aside></div>`,
      price: `<section class="lv-panel nt-price" aria-label="수가표"></section>`,
      event: `<section class="lv-panel nt-ev nt-ev-full" aria-label="이벤트"></section>` }[tab];
    hub.innerHTML = `<header class="lv-head"><div><h1>원내 공지</h1><p>병원 전 직원 공지 · 작성은 공지 담당자만</p></div></header><div class="seg nt-tabs" role="tablist" aria-label="원내 공지 메뉴">${NT_TABS.map(([k, l]) => `<button type="button" role="tab" data-ntt="${k}" aria-selected="${tab === k}" class="${tab === k ? 'active' : ''}">${l}</button>`).join('')}</div>${body}`;
    hub.querySelector('.nt-tabs').onclick = e => { const b = e.target.closest('[data-ntt]'); if (!b || b.dataset.ntt === tab) return; state.ntTab = b.dataset.ntt; try { localStorage.ntTab = state.ntTab; } catch {} renderNoticeHub(); };
    paintNotices(); if (tab === 'price') loadPrice(state.npLang);
  }
  // 수가표: 시트 '수가' 탭을 읽기만(서버 5분 캐시). 할인가는 부가세 전·후 나란히, 中/EN/日 은 한국어 아래 캡션
  const NP_LANGS = [['', '한국어'], ['zh', '中文'], ['en', 'EN'], ['ja', '日本語']];
  async function loadPrice(lang) {
    const P = state.price = state.price || { tr: {} }, need = !P.d || ((lang === 'en' || lang === 'ja') && !P.tr[lang]);
    if (need) { P.err = ''; paintPrice(); try { const j = await api.post({ action: 'price', lang: lang || '' }); P.d = j; if (j.tr) P.tr[lang] = j.tr; } catch (e) { P.err = e.message; } }
    paintPrice(); gsItems.repaint?.();
  }
  function paintPrice() {
    const host = document.querySelector('#noticeHub .nt-price'); if (!host) return;
    const P = state.price || { tr: {} }, d = P.d, lang = state.npLang || '';
    if (!host.querySelector('.np-body')) {
      host.innerHTML = `<div class="np-head"><input type="search" class="np-q" placeholder="시술 이름으로 찾기" aria-label="수가표 검색" value="${esc(state.npQ || '')}"><div class="nte-type np-lang" role="group" aria-label="캡션 언어">${NP_LANGS.map(([k, t]) => `<button type="button" data-lang="${k}" aria-pressed="${lang === k}">${t}</button>`).join('')}</div></div><div class="np-evs"></div><p class="np-meta"></p><div class="np-body"></div>`;
      host.querySelector('.np-q').oninput = e => { state.npQ = e.target.value; paintPrice(); };
      host.querySelector('.np-lang').onclick = e => { const b = e.target.closest('[data-lang]'); if (!b) return; state.npLang = b.dataset.lang; host.querySelectorAll('[data-lang]').forEach(x => x.setAttribute('aria-pressed', x === b)); loadPrice(state.npLang); };
      host.querySelector('.np-evs').onclick = e => { const b = e.target.closest('[data-nid]'); if (b) noticeDlg(b.dataset.nid); };
      host.querySelector('.np-body').onclick = e => { if (e.target.closest('.np-retry')) { state.price = null; loadPrice(lang); } };
    }
    const today = todayKst(), evs = (state.notices?.notices || []).filter(x => isEventN(x) && (isPermN(x) || ((x.from || '') <= today && today <= x.to)));
    host.querySelector('.np-evs').innerHTML = evs.length ? `<span>진행 중 이벤트</span>${evs.map(x => `<button type="button" class="np-ev" data-nid="${esc(x.id)}">${esc(x.title.replace(/^\[이벤트\]\s*/, ''))}</button>`).join('')}` : '';
    host.querySelector('.np-meta').innerHTML = d ? `단위 만원(M) · 시트 ${esc(d.at)} 기준${d.url && !ModeKit.view ? ` · <a href="${esc(d.url)}" target="_blank" rel="noopener">시트에서 수정</a>` : ''}` : '';
    const body = host.querySelector('.np-body');
    if (!d) { body.innerHTML = P.err ? `<p class="muted">${esc(P.err)} <button type="button" class="link-btn np-retry">다시 시도</button></p>` : SKEL(4, 'grid'); return; }
    const tr = P.tr[lang], cap = (ko, zh) => { const t = lang === 'zh' ? zh : tr?.[ko]; return lang && ko && t && t !== ko ? `<small class="np-cap" lang="${lang}">${esc(t)}</small>` : ''; };
    const q = (state.npQ || '').trim().toLowerCase(), hit = (...a) => a.some(v => String(v || '').toLowerCase().includes(q));
    const cards = d.cats.map(c => {
      const rows = !q || hit(c.name, c.zh) ? c.rows : c.rows.filter(r => hit(r.note, r.item, r.opt, r.zh?.item, r.zh?.opt));
      if (!rows.length) return '';
      const gs = []; rows.forEach(r => { const g = gs.at(-1); if (r.note || !g || g.note || g.item !== r.item) gs.push(r.note ? { note: r } : { item: r.item, r, rows: [r] }); else g.rows.push(r); });
      let care = '';
      const tb = gs.map(g => {
        if (g.note) return `<tr class="np-note"><td colspan="3">${esc(g.note.note)}${cap(g.note.note, g.note.zh)}</td></tr>`;
        const cr = g.r.care && g.r.care !== care ? `<span class="np-care">후관리 ${esc(g.r.care.replace(/\s*\n\s*/g, ' '))}${cap(g.r.care, g.r.zh.care)}</span>` : ''; care = g.r.care;
        const line = (r, label, zh, c = '') => `<tr class="${c}"><th scope="row">${esc(label)}${cap(label, zh)}</th><td>${esc(r.sale[0])}</td><td class="vat">${esc(r.sale[1])}</td></tr>`;
        return g.rows.length === 1 && !g.r.opt ? line(g.r, g.item, g.r.zh.item).replace('</th>', cr + '</th>')
          : `<tr class="np-item"><th colspan="3" scope="rowgroup">${esc(g.item)}${cap(g.item, g.r.zh.item)}${cr}</th></tr>` + g.rows.map(r => line(r, r.opt || '·', r.zh.opt, 'np-opt')).join('');
      }).join('');
      return `<article class="np-cat"><h3>${esc(c.name.replace(/\s*\n\s*/g, ' '))}${cap(c.name, c.zh)}</h3><table class="np-tb"><thead><tr><th scope="col"><span class="sr-only">항목</span></th><th scope="col">할인가</th><th scope="col" class="vat">VAT 포함</th></tr></thead><tbody>${tb}</tbody></table></article>`;
    }).join('');
    body.innerHTML = cards ? `<div class="np-grid">${cards}</div>` : '<p class="muted">찾는 시술이 없어요</p>';
  }
  // 오른쪽 이벤트 패널: 이벤트 공지만, 국가별로 나눠 보기(콘텐츠 스튜디오 채널 필터처럼)
  const NT_COUNTRIES = ['한국', '일본', '중화권', '영어권', '기타'];
  const isEventN = x => x.event || /\[이벤트\]/.test(x.title || '');
  const isPermN = x => isEventN(x) && (x.always || !x.to); // 상시 체크했거나 끝 날짜가 없는 이벤트 = 상시 프로모션
  function paintNoticeEv(list) {
    const host = document.querySelector('#noticeHub .nt-ev'); if (!host) return;
    if (!state.notices) { host.innerHTML = `<h2 class="nte-h">이벤트</h2>${SKEL(3)}`; return; }
    const today = todayKst(), evs = list.filter(isEventN), cs = NT_COUNTRIES.filter(c => evs.some(x => x.country === c)), cur = cs.includes(state.ntCountry) ? state.ntCountry : '';
    const dd = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
    const st = x => isPermN(x) ? { k: 0, t: '상시 진행', c: 'on' } : today < x.from ? { k: 1, t: `${dd(today, x.from)}일 후 시작`, c: 'soon' } : today <= (x.to || x.from) ? { k: 0, t: `진행 중 · ${dd(today, x.to || x.from) ? `D-${dd(today, x.to || x.from)}` : '오늘 끝'}`, c: 'on' } : { k: 2, t: '종료', c: 'end' };
    const perm = isPermN, inC = evs.filter(x => !cur || x.country === cur), ty = state.ntType || '';
    const shown = inC.filter(x => !ty || (ty === 'p') === perm(x)).map(x => ({ x, s: st(x) })).sort((a, b) => a.s.k - b.s.k || (a.x.to || '9').localeCompare(b.x.to || '9'));
    const live = shown.filter(e => e.s.k < 2), ended = shown.filter(e => e.s.k === 2);
    const card = ({ x, s }) => { const img = (x.body || '').match(/!\[[^\]]*\]\(((?:assets\/|https:\/\/|nimg:)[^)\s]+)\)/); const pct = !perm(x) && s.k === 0 ? Math.min(100, Math.max(3, (dd(x.from, today) + 1) / (dd(x.from, x.to || x.from) + 1) * 100)) : s.k === 2 ? 100 : 0;
      return `<button type="button" class="nte-card ${s.c}" data-nid="${esc(x.id)}">${img ? ntImgTag(img[1], '', '') : ''}<span class="nte-body"><span class="nte-meta">${x.country ? `<em>${esc(x.country)}</em>` : ''}<span class="nte-st">${esc(s.t)}</span></span><b>${noticeNew(x)}${esc(x.title.replace(/^\[이벤트\]\s*/, ''))}</b>${!perm(x) ? `<small>${esc((x.from || x.to).slice(5).replace('-', '/'))} ~ ${esc(x.to.slice(5).replace('-', '/'))}</small><span class="nte-bar"><i style="width:${pct}%"></i></span>` : `<small>${x.from ? esc(x.from.slice(5).replace('-', '/')) + '부터 ' : ''}상시 진행</small>`}</span></button>`; };
    const nLive = f => inC.filter(x => f(x) && st(x).k < 2).length;
    host.innerHTML = `<div class="nte-head"><h2 class="nte-h">이벤트 <small>${live.length}</small></h2></div>
      <div class="nte-type" role="group" aria-label="프로모션 종류">${[['', '전체', () => true], ['t', '기간제 프로모션', x => !perm(x)], ['p', '상시 프로모션', perm]].map(([k, t, f]) => `<button type="button" data-ty="${k}" aria-pressed="${ty === k}">${t} <small>${nLive(f)}</small></button>`).join('')}</div>
      <div class="sc-who nte-tabs" role="group" aria-label="국가별 보기">${['', ...cs].map(c => `<button type="button" data-ct="${c}" aria-pressed="${cur === c}">${c || '전체'}</button>`).join('')}</div>
      <div class="nte-list">${live.map(card).join('') || '<p class="muted nte-empty">진행 중인 이벤트가 없어요</p>'}</div>
      ${ended.length ? `<details class="nte-past"><summary>지난 이벤트 ${ended.length}</summary><div class="nte-list">${ended.map(card).join('')}</div></details>` : ''}`;
    ntImgs(host);
    host.onclick = e => {
      const y = e.target.closest('[data-ty]'); if (y) { state.ntType = y.dataset.ty; return paintNoticeEv(list); }
      const t = e.target.closest('[data-ct]'); if (t) { state.ntCountry = t.dataset.ct; return paintNoticeEv(list); }
      const b = e.target.closest('[data-nid]'); if (b) noticeDlg(b.dataset.nid);
    };
  }
  // 공지 팝업: 이벤트 카드·캘린더 막대를 누르면 본문을 바로 띄움
  function noticeDlg(id) {
    const x = (state.notices?.notices || []).find(n => n.id === id); if (!x || !can('notice')) return;
    const per = x.from ? (!isPermN(x) ? `${x.from.slice(5).replace('-', '/')} ~ ${x.to.slice(5).replace('-', '/')}` : `${x.from.slice(5).replace('-', '/')}부터 상시`) : (isEventN(x) ? '상시' : '');
    const d = el(`<dialog class="nt-dlg" aria-labelledby="ntdT"><div class="ntd-head"><div><p class="ntd-meta">${x.country ? `<em>${esc(x.country)}</em>` : ''}${isEventN(x) ? `<span>${isPermN(x) ? '상시 프로모션' : '기간제 프로모션'}</span>` : ''}${per ? `<span>${esc(per)}</span>` : ''}</p><h2 id="ntdT">${esc(x.title)}</h2><small>${esc(disp(x.by))} · ${esc(x.at.slice(0, 10).replace(/-/g, '. '))}</small></div><button type="button" class="ntd-x" aria-label="닫기">✕</button></div><div class="nt-body ntd-body">${ntBody(x.body) || '<span class="muted">내용 없음</span>'}</div></dialog>`);
    document.body.append(d); d.showModal(); ntImgs(d); noticeRead(id); d.onclose = () => d.remove(); d.querySelector('.ntd-x').onclick = () => d.close(); d.onclick = e => { if (e.target === d) d.close(); };
  }
  // 공지 기간 캘린더: 일~토 달력 위에 공지 기간을 막대로. 막대를 누르면 그 공지를 펼침
  function paintNoticeCal(list) {
    const host = document.querySelector('#noticeHub .nt-cal'); if (!host) return;
    const month = state.ntMonth || todayKst().slice(0, 7), cols = ['purple', 'orange', 'blue', 'green', 'pink', 'grey'];
    const spans = list.filter(x => x.from && !isPermN(x)).map((x, i) => { const c = TL_COLORS[cols[i % cols.length]]; return { id: x.id, from: x.from, to: x.to || x.from, text: x.title, color: c[0], fg: c[1] }; });
    host.innerHTML = CalKit.head({ month, sub: '이벤트 · 공지 기간' }) + CalKit.grid({ month, holidays: state.holidays || {}, spans, label: `${+month.slice(5)}월 공지 기간` })
      + (state.notices && !spans.length ? '<p class="muted ntc-empty">기간이 들어간 공지가 아직 없어요. 공지를 펼쳐 기간을 넣으면 여기 막대로 보여요.</p>' : '');
    CalKit.bind(host, { onNav: n => { state.ntMonth = CalKit.navMonth(month, n); paintNoticeCal(list); }, onBar: id => noticeDlg(id) });
  }
  function paintNotices() {
    const box = document.querySelector('#noticeHub .nt-panel'); if (!box) { paintNoticeEv(state.notices?.notices || []); return paintPrice(); } // 이벤트·수가표 탭엔 목록 패널이 없음
    const n = state.notices || { notices: [], can: false }, open = state.ntOpen || new Set(); state.ntOpen = open;
    const archives = n.can && Array.isArray(n.archived) ? n.archived : null;
    const archiveButton = x => archives ? `<button type="button" class="nt-archive-btn" data-archive="${esc(x.id)}">보관</button>` : '';
    box.innerHTML = `<div class="nt-head"><h2>원내 공지 <small>${n.notices.length}</small></h2>${n.can ? '<button type="button" class="nt-write" aria-expanded="false">공지 쓰기</button>' : ''}</div>
      ${n.can ? '<form class="nt-form" hidden><input name="title" maxlength="80" placeholder="제목" required aria-label="공지 제목"><textarea name="body" rows="3" maxlength="3000" placeholder="내용 (선택)" aria-label="공지 내용"></textarea><label class="nt-period">기간 <input type="date" name="from" aria-label="기간 시작"> ~ <input type="date" name="to" aria-label="기간 끝"></label><label class="nt-period">국가 <select name="country" aria-label="국가">' + ['', ...NT_COUNTRIES].map(c => '<option value="' + c + '">' + (c || '없음') + '</option>').join('') + '</select></label><label class="nt-pin"><input type="checkbox" name="event"> 이벤트</label><label class="nt-pin"><input type="checkbox" name="always"> 상시</label><label class="nt-pin"><input type="checkbox" name="pin"> 맨 위 고정</label><button class="primary">올리기</button></form>' : ''}
      <ul class="nt-list">${n.notices.slice(0, state.ntAll ? 99 : 5).map(x => `<li class="${x.pin ? 'pin' : ''}"><button type="button" class="nt-title" data-id="${esc(x.id)}" aria-expanded="${open.has(x.id)}">${noticeNew(x)}${x.pin ? '<em>고정</em>' : ''}<b>${esc(x.title)}</b><span>${esc(disp(x.by))} · ${esc(x.at.slice(5, 10).replace('-', '/'))}</span></button>${open.has(x.id) ? `<div class="nt-body">${n.can && state.ntEditId === x.id ? `<form class="nt-form nt-edit" data-eid="${esc(x.id)}"><input name="title" maxlength="80" required value="${esc(x.title)}" aria-label="공지 제목"><textarea name="body" rows="5" maxlength="3000" aria-label="공지 내용">${esc(x.body)}</textarea>${archiveButton(x)}<button type="button" data-ecancel>취소</button><button class="primary">저장</button></form>` : ntBody(x.body) || '<span class="muted">내용 없음</span>'}${n.can ? `<p class="nt-acts"><span class="nt-period">기간 <input type="date" data-pf="${esc(x.id)}" value="${esc(x.from || '')}" aria-label="기간 시작"> ~ <input type="date" data-pt="${esc(x.id)}" value="${esc(x.to || '')}" aria-label="기간 끝"></span><span class="nt-period">국가 <select data-pc="${esc(x.id)}" aria-label="국가">${['', ...NT_COUNTRIES].map(c => `<option value="${c}"${c === (x.country || '') ? ' selected' : ''}>${c || '없음'}</option>`).join('')}</select></span><label class="nt-period"><input type="checkbox" data-pe="${esc(x.id)}"${isEventN(x) ? ' checked' : ''}> 이벤트</label><label class="nt-period"><input type="checkbox" data-pa="${esc(x.id)}"${x.always ? ' checked' : ''}> 상시</label><button type="button" data-edit="${esc(x.id)}">수정</button><button type="button" data-pin="${esc(x.id)}">${x.pin ? '고정 풀기' : '고정'}</button>${state.ntEditId === x.id ? '' : archiveButton(x)}<button type="button" data-del="${esc(x.id)}">삭제</button></p>` : ''}</div>` : ''}</li>`).join('') || (state.notices ? '<li class="muted nt-empty">아직 공지가 없어요</li>' : SKEL(4, 'li'))}</ul>
      ${n.notices.length > 5 ? `<button type="button" class="nt-more">${state.ntAll ? '접기' : `전체 ${n.notices.length}개 보기`}</button>` : ''}
      ${archives ? `<details class="nt-archive"${state.ntArchiveOpen ? ' open' : ''}>
        <summary>보관함 <small>${archives.length}개</small></summary>
        <ul class="nt-list">${archives.map(x => `<li><details class="nt-archived-entry"><summary>${esc(x.title)}</summary><div class="nt-body">${ntBody(x.body) || '<span class="muted">내용 없음</span>'}</div><div class="nt-acts"><button type="button" data-restore="${esc(x.id)}" aria-label="${esc(x.title)} 공지 복원">복원</button></div></details></li>`).join('') || '<li class="muted nt-empty">보관된 공지가 없어요</li>'}</ul>
      </details>` : ''}`;
    const archive = box.querySelector('.nt-archive');
    if (archive) archive.ontoggle = () => { if (archive.isConnected) state.ntArchiveOpen = archive.open; };
    const f = box.querySelector('.nt-form'), w = box.querySelector('.nt-write');
    ntImgs(box); box.querySelectorAll('.nt-form').forEach(ntImgWire);
    if (w) w.onclick = () => { f.hidden = !f.hidden; w.setAttribute('aria-expanded', !f.hidden); if (!f.hidden) f.title.focus(); };
    if (f) f.onsubmit = e => { e.preventDefault(); noticeEdit({ op: 'add', title: f.title.value, body: f.body.value, pin: f.pin.checked, from: f.from.value, to: f.to.value || f.from.value, country: f.country.value, event: f.event.checked || f.always.checked, always: f.always.checked }); };
    box.querySelectorAll('.nt-edit').forEach(ef => { ef.onsubmit = e => { e.preventDefault(); if (state.ntArchiveBusy) return; state.ntEditId = null; noticeEdit({ op: 'edit', id: ef.dataset.eid, title: ef.title.value, body: ef.body.value }); }; });
    box.onclick = e => {
      if (state.ntArchiveBusy) return;
      const ar = e.target.closest('[data-archive],[data-restore]');
      if (ar) return changeNoticeArchive(ar.dataset.restore || ar.dataset.archive, !!ar.dataset.restore, ar, box);
      const ed = e.target.closest('[data-edit]'); if (ed) { state.ntEditId = ed.dataset.edit; paintNotices(); return box.querySelector('.nt-edit textarea')?.focus(); }
      if (e.target.closest('[data-ecancel]')) { state.ntEditId = null; return paintNotices(); }
      const t = e.target.closest('.nt-title'); if (t) {
        const id = t.dataset.id;
        if (open.has(id)) open.delete(id);
        else { open.add(id); noticeRead(id); }
        paintNotices();
        box.querySelector(`.nt-title[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
        return;
      }
      const pin = e.target.closest('[data-pin]'); if (pin) { const x = n.notices.find(y => y.id === pin.dataset.pin); return noticeEdit({ op: 'pin', id: x.id, pin: !x.pin }); }
      const del = e.target.closest('[data-del]'); if (del) return ask(n.notices.find(y => y.id === del.dataset.del)?.title || '', { title: '공지를 삭제할까요?', ok: '삭제', danger: true }).then(ok => ok && noticeEdit({ op: 'delete', id: del.dataset.del }));
      if (e.target.closest('.nt-more')) { state.ntAll = !state.ntAll; paintNotices(); }
    };
    box.onchange = e => {
      const m = e.target.closest('[data-pc],[data-pe],[data-pa]'); if (m) { const id = m.dataset.pc || m.dataset.pe || m.dataset.pa; let ev = box.querySelector(`[data-pe="${id}"]`).checked, al = box.querySelector(`[data-pa="${id}"]`).checked; if (m.dataset.pa && al) ev = true; if (!ev) al = false; return noticeEdit({ op: 'meta', id, country: box.querySelector(`[data-pc="${id}"]`).value, event: ev, always: al }); }
      const t = e.target.closest('[data-pf],[data-pt]'); if (!t) return; const id = t.dataset.pf || t.dataset.pt, f = box.querySelector(`[data-pf="${id}"]`).value, to = box.querySelector(`[data-pt="${id}"]`).value;
      if (f && to && to < f) return toast('끝 날짜가 시작보다 빨라요'); noticeEdit({ op: 'period', id, from: f, to: to || f }); };
    paintNoticeCal(n.notices); paintNoticeEv(n.notices);
  }
  // 전체 검색(Ctrl+F): 이미 받아 둔 데이터만 바로 찾음(서버를 기다리지 않음). 결과를 누르면 그 화면으로 가서 주황 물결 밑줄. 창이 떠 있을 때 Ctrl+F 한 번 더 = 브라우저 기본 찾기
  function gsItems() {
    const out = [], add = (k, t, s, go, find) => { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t) out.push({ k, t, s: s || '', go, find: find || t, h: (t + ' ' + (s || '')).toLowerCase() }); };
    document.querySelectorAll('.sidebar [data-view]').forEach(b => { if (b.offsetParent) add('메뉴', b.textContent, '', () => b.click(), '\u0000'); });
    // 매일 이월되는 같은 업무(원본 id 같음)는 한 줄로: 가장 최근 날짜 기준, 처음~마지막 날짜와 지금 상태 표시
    const gsSt = { todo: '시작 전', doing: '진행 중', done: '완료', check: '확인 필요' }, grp = new Map();
    (state.rows || []).forEach(r => { const k = (r.origin || r.id) + '|' + r.text, g = grp.get(k); if (!g) grp.set(k, { r, first: r.date }); else { if (r.date > g.r.date) g.r = r; if (r.date < g.first) g.first = r.date; } });
    grp.forEach(({ r, first }) => { const st = gsSt[STATUS_ALIAS[r.status] || r.status]; add('업무', r.text, [disp(state.person), first === r.date ? r.date : `${first}~${r.date}`, r.section, st].filter(Boolean).join(' · '), () => { setView('daily'); if (state.sel !== r.date && state.dates?.includes(r.date)) { state.sel = r.date; render(); } return `[data-id="${CSS.escape(r.id)}"]`; }); });
    (state.shared || []).forEach(r => add('일정', r.text, `${r.date}${r.start ? ' ' + r.start : ''} · ${disp(r._who || '공용')}`, () => { setView('daily'); if (state.sharedAnchor !== r.date) { state.sharedAnchor = r.date; renderShared(); } }));
    (state.dir?.tasks || []).forEach(t => add('원장님 숙제', t.text, t.due ? '마감 ' + t.due : '', () => setView('director')));
    (state.notices?.notices || []).forEach(x => add(isEventN(x) ? '이벤트' : '공지', x.title, `${disp(x.by)} · ${String(x.at).slice(0, 10)}`, () => { state.ntTab = 'notice'; state.ntAll = true; setView('notice'); return `.nt-title[data-id="${CSS.escape(x.id)}"]`; }));
    (state.price?.d?.cats || []).forEach(c => c.rows.forEach(r => r.note ? add('수가표', r.note, c.name, gsPrice) : add('수가표', [c.name, r.item, r.opt].filter(Boolean).join(' '), `할인가 ${r.sale[0]} · VAT ${r.sale[1]}`, gsPrice, r.opt || r.item)));
    (window.TrialEvents?.list || []).forEach(e => add('체험단', e.name, `${e.date || ''} ${e.time || ''}`, () => setView('trial')));
    return out;
  }
  function gsPrice() { state.ntTab = 'price'; state.npQ = ''; setView('notice'); }
  function gsMark(target, txt) { // 찾을 때까지 잠깐 기다림(화면이 늦게 그려지거나 파일을 받는 중일 수 있음)
    let n = 0; document.querySelectorAll('.gs-hit').forEach(x => x.classList.remove('gs-hit'));
    const tick = () => {
      let el = target ? document.querySelector(target) : null;
      if (!el && txt !== '\u0000') { const q = txt.slice(0, 30), w = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const p = w.currentNode.parentElement; if (w.currentNode.nodeValue.includes(q) && p.offsetParent && !p.closest('dialog')) { el = p; break; } } }
      if (!el) return ++n < 25 && setTimeout(tick, 120);
      el.classList.add('gs-hit'); el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const off = () => { el.classList.remove('gs-hit'); removeEventListener('pointerdown', off, true); }; setTimeout(() => addEventListener('pointerdown', off, true), 300); setTimeout(off, 8000);
    };
    tick();
  }
  function globalSearch() {
    if (!state.notices) loadNotices(); if (!state.price?.d) loadPrice(state.npLang); // 아직 안 받은 공지·수가표는 뒤에서 받아 결과에 더함
    const d = el(`<dialog class="gs-dlg" aria-label="전체 검색"><div class="gs-box"><input type="search" class="gs-q" placeholder="업무·일정·공지·수가표·메뉴 검색" aria-label="전체 검색" autocomplete="off"><ul class="gs-list" role="listbox"></ul><p class="gs-foot">↑↓ 이동 · Enter 열기 · Esc 닫기 · Ctrl+F 한 번 더 = 이 페이지 찾기</p></div></dialog>`);
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.onclick = e => { if (e.target === d) d.close(); };
    const q = d.querySelector('.gs-q'), list = d.querySelector('.gs-list'); let items = gsItems(), hits = [], cur = 0;
    const hl = t => { let h = esc(t); (q.value.trim().split(/\s+/).filter(Boolean)).forEach(w => { const i = h.toLowerCase().indexOf(esc(w).toLowerCase()); if (i >= 0) h = h.slice(0, i) + '<mark>' + h.slice(i, i + esc(w).length) + '</mark>' + h.slice(i + esc(w).length); }); return h; };
    const paint = () => {
      const ws = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      hits = ws.length ? items.filter(x => ws.every(w => x.h.includes(w))).sort((a, b) => (b.t.toLowerCase().startsWith(ws[0]) - a.t.toLowerCase().startsWith(ws[0])) || a.t.length - b.t.length).slice(0, 60) : [];
      cur = Math.min(cur, Math.max(0, hits.length - 1));
      list.innerHTML = hits.map((x, i) => `<li role="option" data-i="${i}" aria-selected="${i === cur}"><em>${esc(x.k)}</em><b>${hl(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</li>`).join('') || (ws.length ? '<li class="gs-none">찾는 항목이 없어요</li>' : '');
      list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    };
    const open = i => { const x = hits[i]; if (!x) return; d.close(); const t = x.go(); gsMark(typeof t === 'string' ? t : '', x.find); };
    q.oninput = () => { cur = 0; paint(); };
    q.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1); paint(); }
      else if (e.key === 'Enter') { e.preventDefault(); open(cur); }
    };
    list.onclick = e => { const li = e.target.closest('[data-i]'); if (li) open(+li.dataset.i); };
    gsItems.repaint = () => { if (d.isConnected) { items = gsItems(); paint(); } };
    q.focus();
  }
  addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'f') return;
    if (document.querySelector('.gs-dlg')) { document.querySelector('.gs-dlg').close(); return; } // 두 번째 Ctrl+F 는 브라우저 기본 찾기
    if (!accessCode() || state.revOnly) return; // 로그인 전·매출표 전용 계정은 브라우저 기본 찾기
    e.preventDefault(); globalSearch();
  }, true);
  // 아르스킨 전체: 오늘 한눈에 (공지 · 오늘 휴무 · 체험단 방문 · 팀별 바로가기). 볼 수 있는 것만
  // 퇴사 처리: 접속 코드 삭제 + 구글 로그인 차단 + 연월차 명단에서 빼기 (미스타전·원장님·차가영 실장·장혜린 팀장)
  async function offboardPanel() {
    const panelOpener = document.activeElement;
    const previousPanel = document.querySelector('.slide-panel'); previousPanel?._releaseFocus?.(false); previousPanel?.remove();
    const wrap = el(`<div class="slide-panel" role="dialog" aria-modal="true" aria-label="퇴사 처리"><div class="sp-dim"></div><aside class="sp-sheet"><header class="sp-head"><h2>퇴사 처리</h2><button type="button" class="sp-x" aria-label="닫기">${icon('x', 18)}</button></header>
      <p class="muted sp-note">퇴사 처리하면 접속 코드가 모두 지워지고, 연결된 구글 계정은 다시 로그인·가입 신청을 할 수 없어요. 연월차 명단에서도 빠지지만 지난 연월차 기록은 남아요.</p><div class="ob-body"><p class="muted">불러오는 중…</p></div></aside></div>`);
    document.body.append(wrap); requestAnimationFrame(() => wrap.classList.add('open'));
    const close = () => { wrap._releaseFocus?.(); wrap.classList.remove('open'); setTimeout(() => wrap.remove(), 280); };
    wrap.querySelector('.sp-dim').onclick = wrap.querySelector('.sp-x').onclick = close; wrap._releaseFocus = window.UiKit.focusScope(wrap, { onEscape: close, returnFocus: panelOpener, background: [document.querySelector('.app'), $('menuBtn'), $('meBtn'), $('bellBtn')] });
    const body = wrap.querySelector('.ob-body');
    const paint = d => {
      body.innerHTML = `<ul class="ob-list">${d.members.map(m => `<li><div><b>${esc(m.alias || m.name)}</b>${m.alias ? ` <small>${esc(m.name)}</small>` : ''}<span>${esc(m.team || '팀 없음')}${m.emails.length ? ' · ' + esc(m.emails.join(', ')) : ' · 접속 코드만'}</span></div><button type="button" class="ob-rm" data-name="${esc(m.name)}">퇴사 처리</button></li>`).join('') || '<li class="muted">퇴사 처리할 수 있는 직원이 없어요</li>'}</ul>
        ${d.blocked.length ? `<h3 class="cd-sh">차단된 구글 계정</h3><ul class="ob-list">${d.blocked.map(e => `<li><div><span>${esc(e)}</span></div><button type="button" class="ob-un" data-email="${esc(e)}">차단 풀기</button></li>`).join('')}</ul>` : ''}`;
      body.querySelectorAll('.ob-rm').forEach(b => b.onclick = () => ask(`${b.dataset.name}님의 접속 코드를 지우고 구글 로그인을 막아요. 되돌리려면 차단을 풀고 다시 가입 승인을 해야 해요.`, { title: '퇴사 처리할까요?', ok: '퇴사 처리', danger: true }).then(async ok => { if (!ok) return; try { paint(await api.post({ action: 'offboard', op: 'remove', name: b.dataset.name })); toast(`${b.dataset.name}님을 퇴사 처리했어요`); } catch (e) { toast(e.message); } }));
      body.querySelectorAll('.ob-un').forEach(b => b.onclick = async () => { try { paint(await api.post({ action: 'offboard', op: 'unblock', email: b.dataset.email })); toast('차단을 풀었어요. 다시 가입 신청할 수 있어요'); } catch (e) { toast(e.message); } });
    };
    try { paint(await api.post({ action: 'offboard', op: 'list' })); } catch (e) { body.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }
  async function renderClinic() {
    const box = $('clinicHub'), today = todayKst(), wk = shiftDate(today, 6);
    const off = state.leaves.filter(l => l.date === today), ppl = n => staffOf(n);
    const ev = state.trialEv || [], soon = ev.filter(e => e.date >= today && e.date <= wk).sort((a, b) => (a.date + a.time) < (b.date + b.time) ? -1 : 1);
    const nts = (state.notices?.notices || []).slice(0, 4), md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
    const team = (h, items) => `<section class="home-card cl-team"><h2>${h}</h2><nav class="home-links cl-links">${items.map(([go, label, soon]) => soon ? `<span class="cl-soon">${label}<small>준비 중</small></span>` : `<button type="button" data-go="${go}"><span>${label}</span><i aria-hidden="true">›</i></button>`).join('')}</nav></section>`;
    box.innerHTML = `<header class="lv-head"><div><h1>아르스킨 대시보드</h1><p>${fmtDate(today)} · 오늘 병원 전체 현황</p></div></header>
      <div class="cl-grid">
        <section class="home-card cl-card"><div class="cl-h"><h2>원내 공지</h2><button type="button" class="cl-more" data-go="notice">전체 ›</button></div>
          <ul class="cl-list">${nts.map(x => `<li${x.pin ? ' class="pin"' : ''}>${noticeNew(x)}${x.pin ? '<em>고정</em>' : ''}${can('notice') ? `<button type="button" class="cl-notice-link" data-nt-open="${esc(x.id)}">${esc(x.title)}</button>` : `<b>${esc(x.title)}</b>`}<small>${esc(disp(x.by))} · ${esc(x.at.slice(5, 10).replace('-', '/'))}</small></li>`).join('') || (state.notices ? '<li class="muted">아직 공지가 없어요</li>' : SKEL(3, 'li'))}</ul></section>
        <section class="home-card cl-card"><div class="cl-h"><h2>오늘 휴무 <small>${state.dir.ok ? off.length + '명' : ''}</small></h2><button type="button" class="cl-more" data-go="hospital">캘린더 ›</button></div>
          <ul class="cl-chips">${off.map(l => `<li style="--pc:${esc(ppl(l.who).color)}"><i class="lv-dot"></i>${esc(ppl(l.who).label)} <small>${esc(l.kind)}</small></li>`).join('') || (state.dir.ok ? '<li class="muted">모두 출근해요</li>' : SKEL(2, 'li'))}</ul></section>
        ${can('stock') ? (sk => `<section class="home-card cl-card cl-stock"><div class="cl-h"><h2>재고 부족 <small>${sk ? sk.length + '개' : ''}</small></h2><button type="button" class="cl-more" data-go="stock">재고 ›</button></div>
          <ul class="cl-list">${sk ? sk.slice(0, 5).map(x => `<li><em class="tc-st ${x.stock <= 0 ? 'off' : 'wait'}">${x.stock <= 0 ? '품절' : '부족'}</em><b>${esc(x.name)}</b><small>현재 ${x.stock}${typeof (window.StockHub.data().mins || {})[x.key] === 'number' ? ' / 기준 ' + window.StockHub.data().mins[x.key] : ''}</small></li>`).join('') + (sk.length > 5 ? `<li class="muted">외 ${sk.length - 5}개</li>` : '') || '<li class="muted">부족한 품목이 없어요</li>' : SKEL(3, 'li')}</ul></section>`)(window.StockHub?.short()) : ''}
        ${can('trial') ? `<section class="home-card cl-card${can('stock') ? '' : ' cl-wide'}"><div class="cl-h"><h2>체험단 방문 · 7일 <small>${state.trialEv ? soon.length + '건' : '…'}</small></h2><button type="button" class="cl-more" data-go="trial">체험단 ›</button></div>
          <ul class="cl-list cl-trial">${soon.slice(0, can('stock') ? 5 : 8).map(e => `<li><span class="cl-d${e.date === today ? ' on' : ''}">${e.date === today ? '오늘' : md(e.date)}</span><b>${esc(e.name)}</b><small>${esc([e.time, e.agency, e.proc].filter(Boolean).join(' · '))}</small></li>`).join('') || (state.trialEv ? '<li class="muted">7일 안에 잡힌 방문이 없어요</li>' : SKEL(4, 'li'))}</ul></section>` : ''}
      </div>
      <div class="cl-grid cl-teams">
        ${team('마케팅팀', [['calendar', '콘텐츠 스튜디오'], ['daily', '일간보고서'], ['sheet', '원장님 워크시트'], ['team', '마케팅 공용']])}
        ${team('고객케어팀', [['calls', '광고 콜 DB'], ['trial', '체험단'], ['', '예약 현황', true]])}
        ${team('간호·피부팀', [['stock', '재고 관리 · 부족 알림']])}
        ${team('공용', [['notice', '원내 공지'], ['hospital', '연월차 캘린더'], ['offsheet', '오프표 · 연차'], ['overtime', '오버타임']])}
        ${state.offboard ? '<section class="home-card cl-team cl-staff"><h2>직원 관리</h2><nav class="home-links cl-links"><button type="button" class="cl-edit"><span>직원 정보 · 권한 수정</span><i aria-hidden="true">›</i></button><button type="button" class="cl-off"><span>퇴사 처리 · 로그인 차단</span><i aria-hidden="true">›</i></button></nav></section>' : ''}
      </div>`;
    box.querySelectorAll('[data-go]').forEach(b => b.onclick = () => b.dataset.go === 'sheet' ? openDirSheet() : setView(b.dataset.go)); applyPerms();
    box.querySelectorAll('[data-nt-open]').forEach(b => b.onclick = () => noticeDlg(b.dataset.ntOpen));
    box.querySelectorAll('.cl-team').forEach(c => { c.hidden = !c.querySelector('.cl-links > :not(.perm-off)'); }); box.querySelector('.cl-off')?.addEventListener('click', offboardPanel); box.querySelector('.cl-edit')?.addEventListener('click', staffPicker); // 열 수 있는 메뉴가 없는 팀 카드는 숨김
    const missing = (can('trial') && !state.trialEv) || (!state.notices && !renderClinic.ntFail); // 아직 못 받은 값이 있으면 60초 쿨다운 대신 바로 다시 불러온다
    if (renderClinic.busy || (!missing && Date.now() - (renderClinic.at || 0) < 6e4)) return; renderClinic.busy = true; renderClinic.at = Date.now();
    const jobs = [api.post({ action: 'notice', op: 'list' }).then(j => { state.notices = j; }).catch(() => { renderClinic.ntFail = true; })]; if (can('stock')) window.StockHub?.refresh();
    if (can('trial')) jobs.push(api.post({ action: 'trial', op: 'events' }).then(j => { state.trialEv = j.events || []; }).catch(() => { state.trialEv = state.trialEv || []; }));
    await Promise.all(jobs); renderClinic.busy = false;
    if (state.view === 'clinic') renderClinic(); // 응답 전에 다른 화면에 갔다 돌아와도 도착한 값으로 바로 다시 그린다
  }
  function leaveBalance(name, today = todayKst()) {
    const st = (state.staff || []).find(x => x.name === name), en = entitle(st?.hired, today);
    if (!en) return null;
    const used = (state.leaves || []).filter(l => l.who === name && l.date >= en.from && l.date <= today)
      .reduce((n, l) => n + (l.kind === '연차' ? 1 : /반차/.test(l.kind) ? .5 : 0), 0);
    const carry = st.carryFrom === en.from ? +st.carry || 0 : 0, total = en.days + carry; // 이월: 직원 명단에 넣은 값, 그 연차 기간에만
    return { en, used, carry, total, left: total - used };
  }
  // 연월차 캘린더의 사람 이름은 별칭이 아니라 본명(p.name)으로 보인다. 오프표와 같은 이름이라 대조하기 쉽다(2027-01-02). 다른 화면은 별칭 그대로
  function renderHospital() {
    // 한 화면: 사람별 요약 카드(작게) → 캘린더 → 등록 → 월별 사용(잔여) → 예정·지난 내역
    const hb = $('hospitalHub'), head = `<header class="lv-head"><div><h1>연월차 캘린더</h1></div><button type="button" class="lv-form-open">${icon('print', 18)} 양식 작성</button></header>`;
    const box = hb, today = todayKst(), anchor = state.hospAnchor || today, month = anchor.slice(0, 7);
    if (!can('hospital') || state.revOnly) { box.innerHTML = '<p class="empty-note">연월차 캘린더를 볼 권한이 없어요.</p>'; return; }
    const mgr = !!state.offboard, me = lvWho(state.dir.me), first = month + '-01';
    const feed = state.hospFeed, calendarRows = feed?.leaves || state.leaves;
    // The latest offsheet roster controls the filter; historical calendar records never create employee chips.
    const known = staffAll(), ppl = [], ids = new Set();
    (Array.isArray(feed?.roster) ? feed.roster : []).forEach(raw => {
      if (typeof raw !== 'string' || !raw.trim()) return;
      const name = lvWho(raw, known);
      if (!ids.has(name)) { ids.add(name); ppl.push(known.find(p => p.name === name) || staffOf(name)); }
    });
    const who = ids.has(state.hospWho) ? state.hospWho : '';
    if (Array.isArray(feed?.roster) && !who) state.hospWho = '';
    let sel = state.hospSel?.slice(0, 7) === month ? state.hospSel : (today.slice(0, 7) === month ? today : first), WD = ['일', '월', '화', '수', '목', '금', '토'];
    const dayLeaves = d => calendarRows.filter(l => l.date === d && (!who || l.who === who));
    const dayBdays = d => (state.staff || []).filter(x => x.birth && x.birth.slice(5) === d.slice(5) && (mgr || x.name === me) && (!who || x.name === who)).map(x => staffOf(x.name));
    const half = k => /반차/.test(k || '');
    const items = d => [...dayLeaves(d).map(l => { const p = staffOf(l.who); return { text: p.name, sub: l.kind.replace(' 반차', '반차'), color: p.color, half: half(l.kind), title: `${p.name} ${l.kind}${l.memo ? ' · ' + l.memo : ''}` }; }), ...dayBdays(d).map(p => ({ text: `🎂 ${p.name}`, color: p.color }))];
    box.innerHTML = head + `<section class="hosp-cal ac" aria-label="연월차 캘린더">${CalKit.head({ month, sub: feed ? '병원 전 직원' : (mgr ? '병원 전 직원' : '내 연월차') })}
      ${feed && !state.hospError ? `<p class="ac-status">${/^\d{4}-\d{2}$/.test(feed.rosterMonth || '') ? `오프표 ${feed.rosterMonth.slice(0, 4)}년 ${+feed.rosterMonth.slice(5)}월 명단 기준` : '오프표 최신 명단을 불러오지 못했어요. 전체 일정은 볼 수 있어요.'}</p>` : ''}${state.hospPending && !feed ? '<p class="ac-status" role="status">직원 일정을 불러오는 중이에요…</p>' : ''}${state.hospError ? '<p class="ac-status" role="status">전체 직원 일정을 불러오지 못했어요. <button type="button" class="ac-retry">다시 시도</button></p>' : ''}
      <div class="sc-who ac-who"${feed ? '' : ' hidden style="display:none"'} role="group" aria-label="직원 필터">${[{ name: '', label: '전체' }, ...ppl].map(p => `<button type="button" data-who="${esc(p.name)}" aria-pressed="${who === p.name}"${p.name ? ` style="--pc:${esc(p.color)}"` : ''}>${p.name ? '<i class="lv-dot"></i>' : ''}${esc(p.name || p.label)}</button>`).join('')}</div>
      <div class="ac-body"><div class="ac-month">${CalKit.grid({ month, sel, holidays: state.holidays || {}, items, label: `${+month.slice(5)}월 연월차` })}</div>
      <aside class="ac-side"><div class="ac-list" aria-live="polite"></div>${feed && canRegisterLeave() ? `<div class="ac-bar"><button type="button" class="ac-add">+ ${feed.needsApproval ? '연반차 신청 · 오프 등록' : `${leaveTargets().length ? '' : '내 '}연월차·오프 등록`}</button></div>` : ''}</aside></div></section>`;
    box.querySelector('.lv-form-open').onclick = () => {
      const name = mgr && state.hospWho ? state.hospWho : me;
      const person = p => { const st = (state.staff || []).find(x => x.name === p.name) || {}, b = leaveBalance(p.name, today);
        return { ...p, position: st.pos || '', balance: b ? { total: b.total, used: b.used, left: b.left } : null }; };
      window.LeaveForm.open({ me: person(staffOf(name)), people: (mgr ? staffAll() : [staffOf(name)]).map(person), today, selectedDate: sel });
    };
    paintNotices();
    const paintList = () => {
      const d = sel, hol = state.holidays?.[d], ls = dayLeaves(d), bd = dayBdays(d), wd = new Date(d + 'T00:00:00').getDay();
      box.querySelector('.ac-list').innerHTML = `<h3>${+d.slice(5, 7)}월 ${+d.slice(8)}일 ${WD[wd]}요일${d === today ? ' <em>오늘</em>' : ''}</h3>${hol ? `<p class="ac-hol">${esc(hol.name || hol)}</p>` : ''}
        <ul>${ls.map(l => { const p = staffOf(l.who), canDel = !!feed && canCancelLeave(l); return `<li style="--pc:${esc(p.color)}"><i class="ac-bar-c${half(l.kind) ? ' half' : ''}"></i><div><b>${esc(p.name)}</b><span>${esc(l.kind)}${p.team ? ' · ' + esc(p.team) : ''}${l.memo ? ' · ' + esc(l.memo) : ''}</span></div>${l.src ? '<button type="button" class="ac-src" data-src title="오프표에서 온 연차 · 누르면 오프표로">오프표</button>' : ''}${canDel ? `<button type="button" class="ac-del" data-id="${esc(l.id)}" aria-label="${esc(p.name)} ${esc(l.kind)} 취소">취소</button>` : ''}</li>`; }).join('')}${bd.map(p => `<li style="--pc:${esc(p.color)}"><i class="ac-bar-c"></i><div><b>🎂 ${esc(p.name)}</b><span>생일</span></div></li>`).join('')}</ul>${ls.length || bd.length ? '' : '<p class="ac-none">휴무 없음</p>'}`;
    };
    paintList();
    const calHost = box.querySelector('.ac-month');
    CalKit.bind(box.querySelector('.ck-top'), { onNav: n => { state.hospSel = n ? '' : today; state.hospAnchor = n ? CalKit.navMonth(month, n) + '-01' : today; renderHospital(); } });
    CalKit.bind(calHost, { onDay: d => { if (d.slice(0, 7) !== month) { state.hospSel = d; state.hospAnchor = d; return renderHospital(); } sel = state.hospSel = d; CalKit.select(calHost, d); paintList(); if (innerWidth < 1100) box.querySelector('.ac-list')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } });
    box.querySelector('.ac-add')?.addEventListener('click', e => hospAdd(e.currentTarget, sel));
    box.querySelector('.ac-retry')?.addEventListener('click', () => loadHospitalLeaves());
    box.querySelector('.sc-who').onclick = e => { if (!feed) return; const b = e.target.closest('[data-who]'); if (b) { state.hospWho = b.dataset.who; renderHospital(); } };
    box.querySelector('.ac-list').onclick = e => {
      if (e.target.closest('[data-src]')) return offNote();
      const b = e.target.closest('.ac-del'); if (!b) return; const l = calendarRows.find(x => x.id === b.dataset.id);
      if (l && canCancelLeave(l)) ask(`${staffOf(l.who).name} · ${l.date.slice(5).replace('-', '/')} ${l.kind}`, { title: '연월차를 취소할까요?', ok: '취소하기', danger: true }).then(ok => ok && leaveEdit({ action: 'leaveDelete', id: l.id }));
    };
    const cal = box.querySelector('.hosp-cal'), reqs = leaveReqBox(feed, calendarRows); if (reqs) cal.before(reqs);
    renderLeaves(box);
    if (feed) {
      const history = calendarRows.filter(l => l.date.startsWith(month) && (!who || l.who === who))
        .sort((a, b) => a.date.localeCompare(b.date) || a.who.localeCompare(b.who, 'ko'));
      const details = el(`<details class="lv-panel ac-history"${state.hospHistoryOpen ? ' open' : ''}><summary>${+month.slice(5)}월 오프·연월차 기록 <small>${history.length}건</small></summary><ul class="lv-ul">${history.map(l => `<li class="lv-item"><span class="lv-date">${+l.date.slice(5, 7)}/${+l.date.slice(8)}</span><span class="lv-person">${esc(staffOf(l.who).name)}</span><span class="lv-kind">${esc(l.kind)}</span></li>`).join('') || '<li class="lv-empty">이 달에 등록된 기록이 없어요</li>'}</ul></details>`);
      details.ontoggle = () => { state.hospHistoryOpen = details.open; };
      cal.append(details);
    }
    const people = box.querySelector('.lv-people, .lv-me'); people.after(cal); cal.after(...box.querySelectorAll(':scope > .lv-form, :scope > .lv-staff'));
    if (mgr) people.onclick = e => { const c = e.target.closest('.lv-row[data-who]'); if (!c) return; state.hospWho = state.hospWho === c.dataset.who ? '' : c.dataset.who; renderHospital(); $('hospitalHub').querySelector('.hosp-cal')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  }
  // 연반차 신청함: 승인자에게는 대기 목록(승인·반려), 신청자에게는 내 신청 상태
  function leaveReqBox(feed, rows) {
    const all = Array.isArray(feed?.requests) ? feed.requests : []; if (!feed || (!feed.approver && !all.length)) return null;
    const md = d => `${+d.slice(5, 7)}/${+d.slice(8)} (${'일월화수목금토'[new Date(d + 'T00:00:00').getDay()]})`, wait = all.filter(q => q.state === '대기'), done = all.filter(q => q.state !== '대기');
    const same = q => { const n = rows.filter(l => l.date === q.date && l.who !== q.who).map(l => staffOf(l.who).name); return n.length ? ` · 같은 날 휴무 ${n.slice(0, 3).map(esc).join(', ')}${n.length > 3 ? ` 외 ${n.length - 3}명` : ''}` : ''; };
    const li = q => `<li data-id="${esc(q.id)}"><div><b>${feed.approver ? esc(staffOf(q.who).name) + ' · ' : ''}${md(q.date)} ${esc(q.kind)}</b><small>${ago(q.at)} 신청${q.memo ? ' · ' + esc(q.memo) : ''}${q.reason ? ' · 사유: ' + esc(q.reason) : ''}${feed.approver && q.state === '대기' ? same(q) : ''}</small></div>${q.state !== '대기' ? `<em class="lq-st s-${q.state === '승인' ? 'ok' : q.state === '반려' ? 'no' : 'off'}">${esc(q.state)}</em>` : feed.approver ? '<span class="lq-acts" data-edit><button type="button" class="lq-no">반려</button><button type="button" class="lq-ok primary">승인</button></span>' : `<em class="lq-st">승인 대기</em>${canRegisterLeave() ? '<span class="lq-acts" data-edit><button type="button" class="lq-back">신청 취소</button></span>' : ''}`}</li>`;
    const shown = feed.approver ? wait : [...wait, ...done.slice(0, Math.max(0, 5 - wait.length))], more = feed.approver ? done : done.filter(q => !shown.includes(q));
    const box = el(`<section class="lv-panel lq" aria-label="연반차 신청"><h2>${feed.approver ? '연반차 승인' : '내 연반차 신청'}${wait.length ? ` <small>대기 ${wait.length}건</small>` : ''}</h2>${shown.length ? `<ul>${shown.map(li).join('')}</ul>` : '<p class="muted">승인을 기다리는 신청이 없어요.</p>'}${more.length ? `<details${state.lqOpen ? ' open' : ''}><summary>${feed.approver ? '처리한 신청' : '지난 신청'} ${more.length}건</summary><ul>${more.map(li).join('')}</ul></details>` : ''}</section>`);
    box.querySelector('details')?.addEventListener('toggle', e => { state.lqOpen = e.target.open; });
    box.onclick = e => {
      const b = e.target.closest('button'), q = b && all.find(x => x.id === b.closest('li')?.dataset.id); if (!q) return;
      const name = `${feed.approver ? staffOf(q.who).name + ' · ' : ''}${md(q.date)} ${q.kind}`;
      if (b.matches('.lq-ok')) ask(name, { title: '승인할까요? 캘린더와 오프표에 바로 들어가요', ok: '승인' }).then(ok => ok && leaveReqSend({ action: 'leaveDecide', id: q.id, ok: true }));
      if (b.matches('.lq-back')) ask(name, { title: '신청을 취소할까요?', ok: '신청 취소', danger: true }).then(ok => ok && leaveReqSend({ action: 'leaveWithdraw', id: q.id }));
      if (b.matches('.lq-no')) leaveReject(q, name);
    };
    return box;
  }
  function leaveReject(q, name) {
    const d = el(`<dialog class="code-dlg org-dlg lq-dlg" aria-labelledby="lqT"><form method="dialog"><h2 id="lqT">신청을 반려할까요?</h2><p>${esc(name)}</p><label>사유 <input name="reason" maxlength="100" placeholder="신청자에게 보여요 (선택)" autocomplete="off"></label><div class="code-dlg-btns"><button type="button" data-x>닫기</button><button class="primary danger">반려</button></div></form></dialog>`);
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelector('form').onsubmit = e => { e.preventDefault(); const reason = d.querySelector('[name=reason]').value.trim(); d.close(); leaveReqSend({ action: 'leaveDecide', id: q.id, ok: false, reason }); };
  }
  function hospAdd(anchor, date) {
    if (!canRegisterLeave() || !state.hospFeed) return;
    document.querySelector('.hosp-pop')?.remove();
    const self = staffOf(state.dir.me), targets = leaveTargets();
    const pop = el(`<form class="hosp-pop" role="dialog" aria-label="${date} 연월차 등록"><b>${+date.slice(5, 7)}/${+date.slice(8)} ${state.hospFeed.needsApproval ? '연반차 신청 · 오프 등록' : '연월차 등록'}</b>${targets.length ? `<label>직원<select name="who" aria-label="직원" required><option value="">직원을 선택하세요</option>${targets.map(n => `<option value="${esc(n)}"${state.hospWho === n ? ' selected' : ''}>${esc(staffOf(n).name)}</option>`).join('')}</select></label>` : `<span class="hosp-self">${state.hospFeed.needsApproval ? '신청자' : '등록자'}: ${esc(self.name)}</span>`}<div class="hosp-kinds" role="radiogroup">${LEAVE_KINDS.map((k, i) => `<label><input type="radio" name="kind" value="${k}"${i ? '' : ' checked'}>${k}</label>`).join('')}</div><input name="memo" aria-label="연월차 메모" placeholder="메모 (선택)" maxlength="60">${state.hospFeed.needsApproval ? '<small class="muted hosp-ask"></small>' : ''}<div class="hosp-acts"><button type="button" data-x>취소</button><button class="primary">등록</button></div></form>`);
    const hint = pop.querySelector('.hosp-ask'), sync = () => { if (!hint) return; const off = pop.elements.kind.value === '오프'; hint.textContent = off ? '오프는 승인 없이 바로 등록돼요' : '차가영 실장님이 승인하면 캘린더와 오프표에 들어가요'; pop.querySelector('.primary').textContent = off ? '등록' : '신청'; };
    pop.onchange = sync; sync();
    document.body.append(pop); placePop(pop, anchor, { gap: 4 }); (pop.querySelector('select') || pop.querySelector('input[name=kind]:checked')).focus();
    pop.onsubmit = e => { e.preventDefault(); const f = e.target; pop.remove(); leaveEdit({ action: 'leaveAdd', who: f.elements.who?.value, date, kind: f.kind.value, memo: f.memo.value.trim() }); };
    pop.querySelector('[data-x]').onclick = () => pop.remove();
    pop.onkeydown = e => { if (e.key === 'Escape') pop.remove(); };
  }
  // 병원 전 직원: 마케터 + 설정한 직원 명단(이름이 같으면 한 명)
  const PALETTE = ['#1b64da', '#0a8f55', '#e8590c', '#7048e8', '#d6336c', '#0c8599', '#5c940d', '#b35000', '#495057'];
  const DEPTS = ['상담', '코디', '간호', '피부', '마케팅']; // 팀장·실장은 부서 안의 직급이라 부서로만 나눈다
  const deptSel = (cur, attrs = '') => `<select name="team" ${attrs}>${DEPTS.map(d => `<option${d === cur ? ' selected' : ''}>${d}</option>`).join('')}${cur && !DEPTS.includes(cur) ? `<option selected>${esc(cur)}</option>` : ''}</select>`;
  function staffAll() { // 명단에 같은 이름이 있으면 색·별칭·부서를 덮어씀(마케터도)
    const ov = n => (state.staff || []).find(x => x.name === n);
    const out = marketers().map(p => { const o = ov(p.name); return { name: p.name, label: o?.alias || disp(p.name), team: o?.team || '마케팅', color: o?.color || p.color, mk: true }; });
    (state.staff || []).forEach((x, i) => { if (!out.some(o => o.name === x.name)) out.push({ name: x.name, label: x.alias || x.name, team: x.team || '', color: x.color || PALETTE[(i + 3) % PALETTE.length], alias: x.alias || '' }); });
    const rank = t => { const i = DEPTS.indexOf(t); return i < 0 ? 99 : i; };
    return out.sort((a, b) => rank(a.team) - rank(b.team));
  }
  // 이름 맞추기: 오프표 성명(문다솜) · 직원 명단 이름(다솜) · 별칭(장혜린)이 달라도 같은 사람으로 묶는다
  const nameKey = s => String(s ?? '').replace(/\([^)]*\)/g, ' ').replace(/[\s·._\-]+/g, '').replace(/(연차|월차|반차|휴가|대휴|half|off|팀장|실장|주임|대리|과장|부장|인턴|사원)$/i, '').toLowerCase();
  function lvWho(who, list) {
    const k = nameKey(who); if (!k) return who;
    const ps = list || staffAll(), keys = p => [p.name, p.alias, p.label].map(nameKey).filter(Boolean);
    const hit = ps.find(p => keys(p).includes(k)); if (hit) return hit.name; // 본명·별칭·표시 이름이 그대로 같을 때
    const part = ps.filter(p => keys(p).some(q => q.length >= 2 && (k.endsWith(q) || q.endsWith(k)))); // 성이 붙은 오프표 이름(문다솜 ↔ 다솜)
    return part.length === 1 ? part[0].name : who;
  }
  const staffOf = n => { const a = staffAll(); return a.find(p => p.name === n) || a.find(p => p.name === lvWho(n, a)) || { name: n, label: disp(n), color: '#495057' }; };
  function normalizeLeaves() { // state.leaves의 이름을 직원 명단 이름으로 맞춰 요약 카드·월별 표·캘린더가 같은 기준으로 집계되게
    if (ModeKit.view) state.leaves = (state.leaves || []).filter(l => lvWho(l.who) === lvWho(state.dir.me)); // 일반 유저는 본인 것만
    (state.leaves || []).forEach(l => { const n = lvWho(l.who); if (n !== l.who) { l.from = l.from || l.who; l.who = n; } });
    const own = new Set((state.leaves || []).filter(l => !l.src).map(l => l.who + '|' + l.date)); // 같은 날 직접 등록한 건이 있으면 오프표 건은 빼기
    if (own.size) state.leaves = (state.leaves || []).filter(l => !l.src || !own.has(l.who + '|' + l.date));
  }
  // 발생 연차(근로기준법 기본): 1년 미만 = 다 채운 달마다 1일(최대 11) / 1년 이상 = 15일, 3년차부터 2년마다 +1(최대 25). 기간은 입사 기념일 기준
  window.XsApp = { staff: n => { const a = staffAll(), m = lvWho(n, a); return a.find(p => p.name === m) || null; }, staffN: () => staffAll().length, holidays: () => state.holidays || {} }; // 오버타임·오프표(sheet-hub)용: 명단 이름 맞추기·공휴일
  function entitle(hired, today) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(hired || '')) return null;
    const h = new Date(hired + 'T00:00:00'), t = new Date(today + 'T00:00:00'); if (t < h) return null;
    let years = t.getFullYear() - h.getFullYear(); const ann = new Date(h); ann.setFullYear(h.getFullYear() + years); if (ann > t) { years--; ann.setFullYear(ann.getFullYear() - 1); }
    if (years < 1) { let m = (t.getFullYear() - h.getFullYear()) * 12 + t.getMonth() - h.getMonth(); if (t.getDate() < h.getDate()) m--; return { days: Math.min(11, Math.max(0, m)), from: hired, years: 0, months: m }; }
    return { days: Math.min(25, 15 + Math.floor((years - 1) / 2)), from: iso(ann), years };
  }
  console.assert(entitle('2026-01-10', '2026-11-16').days === 10 && entitle('2025-11-16', '2026-11-16').days === 15 && entitle('2022-03-01', '2026-11-16').days === 16 && entitle('2000-01-01', '2026-11-16').days === 25, 'entitle');
  // 연월차: 사람별 요약 카드 · 월별 사용 표 · 예정/지난 내역 (병원 전 직원)
  function renderLeaves(box) {
    const mgr = !!state.offboard, me = lvWho(state.dir.me);
    const y = todayKst().slice(0, 4), today = todayKst(), days = l => l.kind === '연차' ? 1 : /반차/.test(l.kind) ? 0.5 : 0, ppl = mgr ? staffAll() : [staffOf(me)];
    const list = state.leaves.filter(l => l.date.startsWith(y) && (mgr || l.who === me)).sort((a, b) => a.date.localeCompare(b.date));
    const col = n => staffOf(n).color, sum = a => a.reduce((t, l) => t + days(l), 0);
    const fmtD = d => `${+d.slice(5, 7)}/${+d.slice(8)} (${WD[new Date(d + 'T00:00:00').getDay()]})`;
    box.append(el(`<p class="lv-sub">${y}년 ${mgr ? '병원 전 직원' : '내 연월차·오프'} · 연차 1일, 반차 0.5일. 오프는 연차에서 차감하지 않아요.</p>`));
    const form = el(`<div class="lv-form"${mgr ? '' : ' hidden'}>${mgr ? '<button type="button" class="lv-staff-btn" aria-expanded="false">직원 명단 관리</button><button type="button" class="lv-log-btn" aria-expanded="false">입력·삭제 기록</button><button type="button" class="lv-sync-btn" title="마케팅팀 외 캘린더 일정을 오프표에 채워 넣어요">오프표와 맞추기</button>' : ''}</div>`);
    // 직원 명단: 이름·별칭·부서·색 편집 (마케터는 이름만 고정)
    const all = mgr ? staffAll() : [], stored = n => (state.staff || []).find(x => x.name === n) || {};
    const sw = cur => PALETTE.map(c => `<label class="sw" title="${c}"><input type="radio" name="color" value="${c}"${c === cur ? ' checked' : ''}><i style="background:${c}"></i></label>`).join('') + `<label class="sw sw-custom" title="직접 고르기"><input type="color" name="custom" value="${/^#[0-9a-f]{6}$/i.test(cur) ? cur : '#3182f6'}" aria-label="색 직접 고르기"></label>`;
    const mgrEl = el(`<section class="lv-panel lv-staff" hidden><h2>직원 명단 <small>이름·별칭·부서·색을 고칠 수 있어요 · 마케터는 자동 포함</small></h2><ul class="lv-staff-list">${all.map((p, i) => `<li data-i="${i}"><i class="lv-dot" style="--pc:${esc(p.color)}"></i><b>${esc(p.name)}</b>${p.label !== p.name ? `<small class="muted">(${esc(p.label)})</small>` : ''}<span>${esc(p.team || '')}</span><button type="button" class="lv-edit" aria-label="${esc(p.label)} 편집">편집</button>${p.mk ? '' : `<button type="button" class="del" aria-label="${esc(p.label)} 명단에서 빼기">${icon('x', 14)}</button>`}</li>`).join('')}</ul><form class="lv-staff-add"><input name="name" placeholder="이름" required maxlength="20" aria-label="직원 이름"><input name="alias" placeholder="별칭 (선택)" maxlength="20" aria-label="별칭">${deptSel('상담', 'aria-label="부서"')}<input type="date" name="hired" aria-label="입사일" title="입사일" max="${today}"><button class="primary">추가</button></form></section>`);
    const saveStaff = async (list, msg = '직원 명단을 저장했습니다') => { try { await saveStaffList(list); toast(msg); if (list.some(x => x.was && x.was !== x.name)) await loadLeaves(); renderHospital(); $('hospitalHub').querySelector('.lv-staff').hidden = false; $('hospitalHub').querySelector('.lv-staff-btn').setAttribute('aria-expanded', 'true'); } catch (err) { toast(err.message); } };
    const plain = () => (state.staff || []).map(x => ({ ...x }));
    mgrEl.querySelector('.lv-staff-add').onsubmit = e => { e.preventDefault(); const f = e.target; saveStaff([...plain(), { name: f.name.value.trim(), alias: f.alias.value.trim(), team: f.team.value.trim(), hired: f.hired.value, color: PALETTE[((state.staff || []).length + 3) % PALETTE.length] }]); };
    mgrEl.querySelector('.lv-staff-list').onclick = e => {
      const li = e.target.closest('li[data-i]'); if (!li) return; const p = all[+li.dataset.i];
      if (e.target.closest('.del')) { ask('지난 연월차 기록은 그대로 남아요.', { title: `${p.label}을(를) 명단에서 뺄까요?`, ok: '빼기', danger: true }).then(ok => ok && saveStaff(plain().filter(x => x.name !== p.name))); return; }
      if (!e.target.closest('.lv-edit')) return;
      mgrEl.querySelector('.lv-edit-form')?.remove();
      const st = stored(p.name), fm = el(`<form class="lv-edit-form"><label>이름<input name="name" value="${esc(p.name)}" maxlength="20" required${p.mk ? ' readonly title="마케터 이름은 접속 코드와 연결돼 있어 여기서 바꾸지 않아요"' : ''}></label><label>별칭<input name="alias" value="${esc(st.alias || (p.mk && p.label !== p.name ? p.label : ''))}" maxlength="20" placeholder="화면에 보일 이름"></label><label>부서${deptSel(p.team || '')}</label><label>입사일<input type="date" name="hired" value="${esc(st.hired || '')}" max="${today}"></label><label>생일<input type="date" name="birth" value="${esc(st.birth || '')}" max="${today}"></label><label>이월 연차<input type="number" name="carry" value="${leaveBalance(p.name, today)?.carry || ''}" min="0" max="99" step="0.5" placeholder="없으면 비움" title="전년도에서 넘어온 연차. 다음 입사 기념일 전까지 잔여에 더해요"></label><div class="lv-sw" role="radiogroup" aria-label="배경 색">${sw(p.color)}</div><div class="lv-edit-acts"><button type="button" data-x>취소</button><button class="primary">저장</button></div></form>`);
      li.after(fm); fm.querySelector('input[name=alias]').focus();
      fm.querySelector('input[name=custom]').oninput = ev => { fm.querySelectorAll('input[name=color]').forEach(r => r.checked = false); ev.target.dataset.used = '1'; };
      fm.querySelector('[data-x]').onclick = () => fm.remove();
      fm.onsubmit = ev => { ev.preventDefault();
        const name = fm.name.value.trim(), color = fm.querySelector('input[name=color]:checked')?.value || (fm.custom.dataset.used ? fm.custom.value : p.color);
        const rec = { name, was: p.name, alias: fm.alias.value.trim(), team: fm.team.value.trim(), color, hired: fm.hired.value, birth: fm.birth.value }, from = entitle(rec.hired, today)?.from || '', cv = +fm.carry.value || 0;
        if (cv && !from) return toast('이월 연차는 입사일을 먼저 넣어 주세요');
        Object.assign(rec, { carry: cv ? String(cv) : '', carryFrom: cv ? from : '' }); // 이번 연차 기간(입사 기념일 기준)에만 적용
        const list = plain(); const i = list.findIndex(x => x.name === p.name); if (i >= 0) list[i] = { ...list[i], ...rec }; else list.push(rec);
        saveStaff(list, `${rec.alias || name} 정보를 저장했습니다`); };
    };
    if (mgr) form.querySelector('.lv-staff-btn').onclick = e => { mgrEl.hidden = !mgrEl.hidden; e.currentTarget.setAttribute("aria-expanded", !mgrEl.hidden); };
    if (mgr) { box.append(form); box.append(mgrEl); }
    // 잔여: 입사일 기준 발생 연차 - 발생 시작일부터 오늘까지 쓴 날 (앞으로 예정된 휴가는 따로 '예정'으로)
    const balance = n => leaveBalance(n, today);
    const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')), curM = today.slice(5, 7);
    if (!mgr) { // 본인 카드(크게) + 개인 설정
      const p = staffOf(me), st = (state.staff || []).find(x => x.name === me) || {}, b = balance(me), mine = list, up = sum(mine.filter(l => l.date >= today)), on = memoOn();
      const card = el(`<section class="lv-panel lv-me" style="--pc:${esc(p.color)}"><div class="lvm-top"><i class="lv-dot"></i><div><h2>${esc(p.label)}${p.label !== me ? ` <small>(${esc(me)})</small>` : ''}</h2><p class="muted">${esc(p.team || st.team || '')}${st.hired ? ` · 입사 ${esc(st.hired.replace(/-/g, '. '))}` : ''}${b ? ` · ${b.en.years ? `근속 ${b.en.years}년` : `입사 ${b.en.months}개월`}` : ''}</p></div></div>
        <dl class="lvm-nums"><div><dt>잔여</dt><dd class="${b && b.left < 0 ? 'neg' : ''}">${b ? b.left : '—'}<small>일</small></dd></div><div><dt>발생</dt><dd>${b ? b.en.days : '—'}<small>일</small></dd></div>${b?.carry ? `<div><dt>이월</dt><dd>${b.carry}<small>일</small></dd></div>` : ''}<div><dt>사용</dt><dd>${b ? b.used : sum(mine.filter(l => l.date <= today))}<small>일</small></dd></div><div><dt>예정</dt><dd>${up}<small>일</small></dd></div></dl>
        <span class="lv-meter lvm-meter" aria-hidden="true"><i style="width:${b && b.total ? Math.min(100, b.used / b.total * 100) : 0}%"></i></span>
        ${b ? '' : '<p class="muted lvm-note">입사일이 등록되면 잔여 연차가 계산돼요. 관리자에게 입사일 등록을 요청해 주세요.</p>'}
        <button type="button" class="lvm-go" data-set="me"><b>개인 설정은 마이페이지에서</b><small>별칭 · 구글 연동 · 알림 · 로그아웃</small><i aria-hidden="true">›</i></button></section>`);
      card.querySelector('.lvm-go').onclick = () => setView('me');
      box.append(card);
    } else box.append(el(`<ul class="lv-people lv-roster" aria-label="직원별 연차 · 눌러서 캘린더 필터">${ppl.map(p => { const mine = list.filter(l => l.who === p.name), up = sum(mine.filter(l => l.date >= today)), b = balance(p.name), on = state.hospWho === p.name;
      const tip = b ? `발생 ${b.en.days}${b.carry ? ` + 이월 ${b.carry} = 총 ${b.total}` : ''} · 사용 ${b.used} · 예정 ${up} · ${b.en.years ? `근속 ${b.en.years}년` : `입사 ${b.en.months}개월`}${b.left < 0 ? ' · 잔여가 음수: 발생·이월보다 많이 썼어요(이월·조정 확인)' : ''}` : '입사일을 넣으면 잔여 연차가 계산돼요';
      return `<li><button type="button" class="lv-row${on ? ' on' : ''}" style="--pc:${col(p.name)}" data-who="${esc(p.name)}" aria-pressed="${on}" title="${esc(tip)}">
        <i class="lv-dot"></i><b>${esc(p.name)}</b><small>${esc(p.team || '')}</small>
        <span class="lv-meter" aria-hidden="true"><i style="width:${b && b.total ? Math.min(100, b.used / b.total * 100) : 0}%"></i></span>
        <span class="lv-sub2">${b ? `사용 ${b.used}/${b.total}${b.carry ? ` (이월 ${b.carry})` : ''}${up ? ` · 예정 ${up}` : ''}` : `사용 ${sum(mine)}`}</span>
        <span class="lv-num${b && b.left < 0 ? ' neg' : ''}">${b ? `<strong>${b.left}</strong>일` : '<span class="muted">—</span>'}</span></button></li>`; }).join('')}</ul>`));
    box.append(el(`<section class="lv-panel"><h2>월별 사용 · 잔여</h2><div class="lv-table-wrap"><table class="lv-table"><thead><tr><th scope="col">이름</th>${months.map(m => `<th scope="col"${m === curM ? ' class="cur"' : ''}>${+m}월</th>`).join('')}<th scope="col">합계</th><th scope="col" class="lv-leftcol">잔여</th></tr></thead><tbody>${ppl.map(p => { const mine = list.filter(l => l.who === p.name);
      return `<tr style="--pc:${col(p.name)}"><th scope="row"><i class="lv-dot"></i>${esc(p.name)}</th>${months.map(m => { const v = sum(mine.filter(l => l.date.slice(5, 7) === m)); return `<td class="${m === curM ? 'cur' : ''}${v ? ' on' : ''}">${v ? `<span style="--a:${Math.min(1, .25 + v * .25)}">${v}</span>` : ''}</td>`; }).join('')}<td class="lv-total">${sum(mine)}</td>${(() => { const b = balance(p.name); return `<td class="lv-left${b && b.left < 0 ? ' neg' : ''}" title="${b ? `발생 ${b.en.days}일${b.carry ? ` + 이월 ${b.carry}일` : ''} - 사용 ${b.used}일` : '입사일을 넣으면 계산돼요'}">${b ? b.left : '—'}</td>`; })()}</tr>`; }).join('')}</tbody></table></div></section>`));
    const kIdx = l => LEAVE_KINDS.indexOf(l.kind) >= 0 ? LEAVE_KINDS.indexOf(l.kind) : 1; // 오프표의 '반차'는 오전 반차 색으로
    const item = l => `<li class="lv-item" style="--pc:${col(l.who)}"><span class="lv-date">${fmtD(l.date)}</span><span class="lv-person"><i class="lv-dot"></i>${esc(staffOf(l.who).name)}</span><span class="lv-kind k-${kIdx(l)}">${esc(l.kind)}</span><span class="lv-memo">${esc(l.memo || '')}</span>${l.src ? '<button type="button" class="lv-src" data-src title="오프표에서 온 연차 · 누르면 오프표로" aria-label="오프표로 이동">오프표</button>' : ''}${canCancelLeave(l) ? `<button type="button" class="del" data-id="${esc(l.id)}" aria-label="${esc(staffOf(l.who).name)} ${l.date} ${esc(l.kind)} 삭제">${icon('x', 14)}</button>` : ''}</li>`;
    const up = list.filter(l => l.date >= today), past = list.filter(l => l.date < today).reverse();
    const panel = el(`<div class="lv-lists"><section class="lv-panel"><h2>예정 <small>${up.length}</small></h2><ul class="lv-ul">${up.map(item).join('') || '<li class="lv-empty">예정된 휴가가 없어요</li>'}</ul></section>${mgr ? `<section class="lv-panel"><h2>지난 내역 <small>${past.length}</small></h2><ul class="lv-ul lv-past">${past.slice(0, 20).map(item).join('') || '<li class="lv-empty">아직 사용한 휴가가 없어요</li>'}</ul>${past.length > 20 ? '<button type="button" class="link-btn lv-more">더보기</button>' : ''}</section>` : ''}</div>`);
    panel.onclick = e => { const more = e.target.closest('.lv-more'); if (more) { const ul = panel.querySelector('.lv-past'), n = ul.children.length; ul.insertAdjacentHTML('beforeend', past.slice(n, n + 20).map(item).join('')); if (ul.children.length >= past.length) more.remove(); return; }
      if (e.target.closest('[data-src]')) return offNote(); const b = e.target.closest('.del'); if (!b) return; const l = list.find(x => x.id === b.dataset.id); if (l && canCancelLeave(l)) ask(`${staffOf(l.who).name} · ${l.date.slice(5).replace('-', '/')} ${l.kind}`, { title: '연월차를 취소할까요?', ok: '취소하기', danger: true }).then(ok => ok && leaveEdit({ action: 'leaveDelete', id: l.id })); };
    if (mgr) box.append(panel);
    if (mgr) { // 관리자: 입력·삭제 기록
      const lg = el('<section class="lv-panel lv-log" hidden><h2>입력·삭제 기록 <small class="lv-log-n">최근 300건 · 관리자만</small></h2><div class="lv-log-body"></div></section>'); panel.after(lg);
      form.querySelector('.lv-sync-btn').hidden = !leaveTargets().length;
      form.querySelector('.lv-sync-btn').onclick = async e => { const btn = e.currentTarget; if (!(await ask('마케팅팀 외 직원의 올해·작년 연월차를 오프표의 같은 칸에 채워요. 이미 다른 글자가 있는 칸은 건드리지 않아요.', { title: '오프표와 맞출까요?', ok: '맞추기' }))) return;
        btn.disabled = true; btn.classList.add('is-busy'); const bz = toast.busy('오프표와 맞추는 중…');
        try { const j = await api.post({ action: 'leaveSync' }); bz.done(`오프표에 ${j.ok}건 채웠어요 · 이미 같음 ${j.same}건${j.miss.length ? ` · 못 넣음 ${j.miss.length}건` : ''}`);
          if (j.miss.length) ask(j.miss.slice(0, 30).map(m => `${staffOf(m.who).name} ${m.date.slice(5).replace('-', '/')} ${m.kind} — ${m.why}`).join('\n') + (j.miss.length > 30 ? `\n외 ${j.miss.length - 30}건` : ''), { title: `오프표에 못 넣은 ${j.miss.length}건`, ok: '확인' });
          loadLeaves(); loadHospitalLeaves(); }
        catch (er) { bz.fail(er.message); } btn.disabled = false; btn.classList.remove('is-busy'); };
      form.querySelector('.lv-log-btn').onclick = async e => { lg.hidden = !lg.hidden; e.currentTarget.setAttribute('aria-expanded', !lg.hidden); if (lg.hidden) return;
        const host = lg.querySelector('.lv-log-body'); host.innerHTML = SKEL(5);
        try { const j = await api.post({ action: 'leaveLog' }); lg.querySelector('.lv-log-n').textContent = `${(j.log || []).length}건 · 최근 300건까지 · 관리자만`; host.innerHTML = `<div class="lv-table-wrap"><table class="lv-table lv-logt"><thead><tr><th scope="col">시각</th><th scope="col">작업</th><th scope="col">대상</th><th scope="col">날짜</th><th scope="col">종류</th><th scope="col">메모</th><th scope="col">처리자</th></tr></thead><tbody>${(j.log || []).map(x => `<tr><td>${esc((m => m ? `${m[2]}/${m[3]} ${m[4].padStart(2, '0')}:${m[5]}` : x.at)(String(x.at).match(/(\d{4})-(\d{1,2})-(\d{1,2})\D+(\d{1,2}):(\d{2})/)))}</td><td><span class="lg-act ${x.act === '삭제' ? 'del' : 'add'}">${esc(x.act)}</span></td><td>${esc(staffOf(x.who).name)}</td><td>${esc(x.date.slice(5).replace('-', '/'))}</td><td>${esc(x.kind)}</td><td>${esc(x.memo)}</td><td>${esc(disp(x.by))}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">아직 기록이 없어요. 이제부터 등록·취소가 여기 쌓여요.</td></tr>'}</tbody></table></div>`; }
        catch (err) { host.innerHTML = `<p class="muted">${esc(err.message)}</p>`; } };
    }
  }
  // 태그 관리: 카드로 4~5개씩. 지운 태그는 '태그 휴지통'(영구 보관)으로 가고 칩 표시를 멈춘다. 복원 가능.
  function renderTagAdmin(box) {
    const found = new Map(), gone = new Set(state.deletedTags.map(t => t.tag));
    const scan = rows => (rows || []).forEach(r => { const m = String(r.text).match(CAT_RE); if (m && r.text.slice(m[0].length)) found.set(m[1], (found.get(m[1]) || 0) + 1); });
    marketers().forEach(p => scan(state.team[p.name])); scan(state.rows); scan(state.shared);
    Object.keys(state.tags).forEach(t => found.has(t) || found.set(t, 0));
    const tags = [...found.keys()].filter(t => !gone.has(t)).sort((a, b) => a.localeCompare(b, 'ko'));
    box.append(el(`<div class="dir-head"><h1>태그 관리</h1><p>업무 앞에 <b>Figo)</b> <b>촬영)</b> 처럼 직접 쓰는 방식은 그대로입니다. 여기서는 색·표시 이름·설명을 정하고, 안 쓰는 태그는 지울 수 있습니다.</p></div>`));
    const grid = el('<div class="tag-grid"></div>');
    tags.forEach(t => {
      const cur = state.tags[t] || {};
      const card = el(`<form class="tag-card"><div class="tag-card-head"><span class="cat" data-tag="${esc(t)}" style="${tagStyle(t)}">${esc(tagLabel(t))}</span><code>${esc(t)})</code><button type="button" class="tag-del" title="태그 휴지통으로" aria-label="${esc(t)} 태그 삭제">${icon('trash', 16)}</button></div>
        <input name="label" placeholder="표시 이름" aria-label="${esc(t)} 표시 이름" value="${esc(cur.label || '')}" maxlength="20">
        <div class="swatches" role="radiogroup" aria-label="${esc(t)} 색">${Object.entries(TAG_COLORS).map(([k, c]) => `<label title="${k}"><input type="radio" name="color" value="${k}"${cur.color === k ? ' checked' : ''}><span style="background:${c[0]};border-color:${c[1]}"></span></label>`).join('')}</div>
        <input name="desc" placeholder="설명" aria-label="${esc(t)} 설명" value="${esc(cur.desc || '')}" maxlength="60">
        <button class="primary">저장</button></form>`);
      card.onsubmit = async e => {
        e.preventDefault(); const f = e.target;
        try { const j = await api.post({ action: 'tagSave', tag: t, label: f.label.value.trim(), color: f.color.value || '', desc: f.desc.value.trim() }); state.tags = Object.fromEntries((j.tags || []).map(x => [x.tag, x])); toast(`${t} 태그를 저장했습니다`); renderTeam(); render(); } catch (err) { toast(err.message); }
      };
      card.querySelector('.tag-del').onclick = () => tagTrash('tagDelete', t);
      grid.append(card);
    });
    if (!tags.length) grid.append(el('<p class="muted">아직 태그가 없습니다. 업무 앞에 "분류)" 를 붙여 쓰면 여기에 나타납니다.</p>'));
    box.append(grid);
    const trash = el(`<details class="sec tag-trash"><summary>태그 휴지통 <small class="sec-count">${state.deletedTags.length}개 · 영구 보관</small></summary><div class="tag-trash-list">${state.deletedTags.map(t => `<div class="tag-trash-item"><span class="cat">${esc(t.label || t.tag)}</span><code>${esc(t.tag)})</code><small class="muted">${t.deletedAt ? new Date(t.deletedAt).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }) : ''} · ${esc(disp(t.by || ''))}</small><button type="button" data-restore="${esc(t.tag)}">복원</button></div>`).join('') || '<p class="muted">비어 있습니다.</p>'}</div></details>`);
    trash.onclick = e => { const b = e.target.closest('[data-restore]'); if (b) tagTrash('tagRestore', b.dataset.restore); };
    box.append(trash);
  }
  async function tagTrash(action, tag) {
    if (action === 'tagDelete' && !(await ask('업무 글은 그대로 두고 칩 표시만 멈춰요. 설정 → 태그 휴지통에서 언제든 복원할 수 있어요.', { title: `"${tag}" 태그를 지울까요?`, ok: '삭제', danger: true }))) return;
    try { const j = await api.post({ action, tag }); state.tags = Object.fromEntries((j.tags || []).map(x => [x.tag, x])); state.deletedTags = j.deletedTags || []; toast(action === 'tagDelete' ? '태그를 휴지통으로 옮겼습니다' : '태그를 복원했습니다'); renderTeam(); render(); }
    catch (e) { toast(e.message); }
  }


  /* ---------- 원장님 알림: 원장님 접속 코드로 연 창에서만. 재촉(마케터 버튼)과 미달성 경고 ---------- */
  const NAG_DEFAULT = '🔥 원장님!! 블로그 쓰셨어요? 숙제는요??  워크시트 확인해주세요!! 🔥';
  const isBoss = () => state.dir.me === DIRECTOR_WHO;
  function nag(reason, ackAt, msg) { // ackAt: 재촉으로 뜬 경고면 닫을 때 '확인'을 서버에 기록. msg: 마케터가 정한 재촉 문구
    const NAG = msg || NAG_DEFAULT;
    try { if ('Notification' in window && Notification.permission === 'granted') new Notification('아르스킨 대시보드', { body: NAG, icon: 'assets/arskin-icon.png', tag: 'arskin-nag' }); } catch {}
    if (document.querySelector('.nag-dlg')) return;
    const dlg = el(`<dialog class="code-dlg nag-dlg" role="alertdialog" aria-labelledby="nagT"><h2 id="nagT">${esc(NAG)}</h2><p>${esc(reason)}</p><div class="tr-acts"><button type="button" class="nag-later">나중에</button><button type="button" class="primary nag-go">워크시트 열기</button></div></dialog>`);
    dlg.querySelector('.nag-later').onclick = () => dlg.close(); dlg.querySelector('.nag-go').onclick = () => { dlg.close(); openDirSheet(); };
    dlg.onclose = () => { dlg.remove(); if (ackAt) api.post({ action: 'nudgeAck', at: ackAt }).catch(() => {}); }; document.body.append(dlg); dlg.showModal();
  }
  const once = key => { try { if (localStorage[key] === todayKst()) return false; localStorage[key] = todayKst(); } catch {} return true; };
  async function bossCheck() {
    if (!isBoss()) { // 마케터: 내가 보낸 재촉을 원장님이 확인했는지
      if (!state.dir.me) return;
      try {
        const since = localStorage.ackSeen || new Date().toISOString(); if (!localStorage.ackSeen) localStorage.ackSeen = since;
        const j = await api.get({ action: 'nudgeAcks', since }, 60000);
        if (j.acks?.length) { localStorage.ackSeen = j.acks.map(a => a.ack).sort().pop(); bigNotice('원장님이 확인했어요 👀'); }
      } catch { return false; }
      return;
    }
    try { // 1) 재촉 받은 것
      const since = localStorage.nudgeSeen || new Date(Date.now() - 864e5).toISOString();
      const j = await api.get({ action: 'nudges', since }, 60000);
      if (j.nudges?.length) { const last = j.nudges[j.nudges.length - 1]; localStorage.nudgeSeen = last.at; nag(`${[...new Set(j.nudges.map(n => disp(n.from)))].join(', ')}님이 재촉했습니다.`, last.at, last.msg); return; }
    } catch { return false; }
    try { // 2) 배치한 날 끝내지 못한 업무 (전날에서 넘어온 미완료) / 오후 6시 이후 오늘 미완료
      const d = todayKst(), rows = (await api.get({ who: DIRECTOR_WHO, from: d, to: d })).rows.filter(r => r.section === '원장님리스트' && !isDone(r));
      const late = rows.filter(r => (r.created || d) < d), hour = +new Date(Date.now() + 9 * 36e5).toISOString().slice(11, 13);
      if (late.length && once('nagLate')) return nag(`지난날 끝내지 못한 업무가 ${late.length}개 있습니다.`);
      // 정기 재촉: 13시·15시·18시 (그 시각이 지났는데 아직 안 띄웠으면 한 번만)
      const slot = [18, 15, 13].find(h => hour >= h);
      if (slot && once('nagAt' + slot)) { [13, 15, 18].filter(h => h < slot).forEach(h => once('nagAt' + h)); nag(`정기 재촉 · ${slot}시${rows.length ? ` · 남은 업무 ${rows.length}개` : ''}`); }
    } catch { return false; }
  }
  poll(bossCheck, 60e3); // 창이 열려 있는 동안 1분마다(느리면 간격을 늘림)
  function bigPeek(title, text) {
    const dlg = el(`<dialog class="code-dlg peek-dlg"><p class="muted">${esc(title)}</p><h2>${esc(text)}</h2><button type="button" class="primary">닫기</button></dialog>`);
    dlg.querySelector('button').onclick = () => dlg.close(); dlg.onclose = () => dlg.remove(); document.body.append(dlg); dlg.showModal();
  }
  // 화면 가운데 큰 확인 메시지(누르거나 3초 뒤 사라짐)
  /* ---------- 일정 알림: 아침 오늘 일정 요약 · 30분 전 알림 · PC 알림 ---------- */
  // 확인(또는 Enter·Space)을 눌러야 닫히는 알림 카드. 여러 개면 차례로
  const alertQ = [];
  function alertCard(title, lines = [], sub = '') {
    alertQ.push({ title, lines, sub }); if (alertQ.length === 1) showAlert();
  }
  function showAlert() {
    const a = alertQ[0]; if (!a) return;
    // <dialog>.showModal(): 다른 대화상자가 열려 있어도 그 위(top layer)에 뜬다
    const n = el(`<dialog class="al-wrap" role="alertdialog" aria-labelledby="alT"><div class="al-card"><h2 id="alT"></h2>${a.sub ? '<p class="al-sub"></p>' : ''}<ul class="al-list"></ul><button type="button" class="primary al-ok">확인 <small>Enter</small></button></div></dialog>`);
    n.querySelector('h2').textContent = a.title; if (a.sub) n.querySelector('.al-sub').textContent = a.sub;
    const ul = n.querySelector('.al-list'); a.lines.forEach(l => { const li = el('<li></li>'); if (l.time) li.append(el(`<b>${esc(l.time)}</b>`)); li.append(document.createTextNode(l.text)); if (l.hot) li.classList.add('hot'); ul.append(li); }); if (!a.lines.length) ul.remove();
    // 입력하던 키(한글 조합 중·뜬 직후 0.6초)로는 닫히지 않게: 읽기 전에 사라지고 글자가 먹히던 문제
    const t0 = Date.now(), close = () => { if (!n.isConnected) return; n.close(); n.remove(); alertQ.shift(); showAlert(); };
    n.addEventListener('keydown', e => { if (e.isComposing || e.keyCode === 229 || Date.now() - t0 < 600) { e.preventDefault(); return; } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } });
    n.addEventListener('cancel', e => { e.preventDefault(); if (Date.now() - t0 >= 600) close(); }); // Esc
    n.querySelector('.al-ok').onclick = close;
    document.body.append(n); n.showModal(); n.querySelector('.al-ok').focus();
  }
  // PC(운영체제) 알림: 처음 누르거나 키를 칠 때 한 번 허락을 묻는다
  const pcOK = () => 'Notification' in window && Notification.permission === 'granted';
  const askPC = () => { removeEventListener('pointerdown', askPC); removeEventListener('keydown', askPC); try { if ('Notification' in window && Notification.permission === 'default') Promise.resolve(Notification.requestPermission()).catch(() => {}); } catch {} };
  addEventListener('pointerdown', askPC); addEventListener('keydown', askPC);
  function pcNotify(body, tag) {
    if (!pcOK()) return;
    try { const n = new Notification(`${disp(state.dir.me || '') || '아르스킨'}에게 알림이 왔어요!`, { body, tag, icon: 'assets/arskin-icon.png', requireInteraction: true }); n.onclick = () => { focus(); n.close(); }; } catch {}
  }
  // 내 오늘 일정: 내 타임라인 블록 + 공용 캘린더의 시간 있는 일정(공용·내 것)
  const REM = { day: '', evs: [] }, remSeen = () => { try { return JSON.parse(localStorage.remSeen || '{}'); } catch { return {}; } }, remMark = (k) => { const m = remSeen(); const d = todayKst(); Object.keys(m).forEach(x => { if (!x.startsWith(d)) delete m[x]; }); m[d + '|' + k] = 1; try { localStorage.remSeen = JSON.stringify(m); } catch {} };
  async function loadMyDay() {
    const me = state.dir.me, d = todayKst(); if (!me || state.revOnly || !C.PEOPLE.some(p => p.name === me)) return;
    try {
      const dir = me === DIRECTOR_WHO, [mine, sh = { rows: [] }] = await api.many([{ who: me, from: d, to: d }, ...(dir ? [] : [{ who: SHARED, from: d, to: d }])]); if (mine.error) throw new Error(mine.error);
      const evs = [...(mine.rows || []).filter(r => r.date === d && r.section === '원장님일정' && r.start),
        ...(sh.rows || []).filter(r => r.date === d && r.section === '일정' && r.start && (!r.col || r.col === '공용' || r.col === me))]
        .filter(r => isFinite(toMin(r.start)) && !isDone(r) && !remOff(r.id)).map(r => ({ k: r.id, start: r.start, end: r.end, text: String(r.text).replace(/\s*\n\s*/g, ' / ') }));
      const seenT = new Set(); REM.evs = evs.filter(e => { const t = e.start + e.text.replace(/\s/g, ''); if (seenT.has(t)) return false; seenT.add(t); return true; }).sort((a, b) => toMin(a.start) - toMin(b.start)); REM.day = d;
      // 아침 한 번: 오늘 일정 요약(체험단·리얼모델 강조)
      const k0 = new Date(Date.now() + 9 * 36e5), now0 = k0.getUTCHours() * 60 + k0.getUTCMinutes(), up = REM.evs.filter(e => toMin(e.end || e.start) > now0);
      if (!remSeen()[d + '|morning']) { remMark('morning'); } else up.length = 0; // 하루 첫 확인 때만(일정이 없었으면 그날은 건너뜀)
      if (up.length) {
        alertCard(`오늘 ${up.length < REM.evs.length ? '남은 ' : ''}일정 ${up.length}건`, up.map(e => ({ time: e.start + (e.end ? '~' + e.end : ''), text: e.text, hot: /체험단|리얼모델|인플루언서/.test(e.text) })), '일정 30분 전에 다시 알려 드려요');
        pcNotify(`오늘 일정 ${up.length}건 · ${up.slice(0, 3).map(e => e.start + ' ' + e.text).join(' / ')}`, 'morning-' + d); }
      checkRem();
    } catch {}
  }
  function checkRem() {
    if (REM.day !== todayKst()) return;
    const k = new Date(Date.now() + 9 * 36e5), now = k.getUTCHours() * 60 + k.getUTCMinutes(), seen = remSeen();
    REM.evs.forEach(e => { if (remOff(e.k)) return; const left = toMin(e.start) - now; if (left > 30 || left < 0 || seen[REM.day + '|' + e.k + e.start]) return; remMark(e.k + e.start);
      const msg = left >= 29 ? '30분 전입니다' : left > 0 ? `${left}분 전입니다` : '지금 시작합니다';
      alertCard(`「${e.text}」 ${msg}`, [{ time: e.start + (e.end ? '~' + e.end : ''), text: e.text }]); pcNotify(`${e.start} ${e.text} · ${msg}`, 'rem-' + e.k); });
  }
  setInterval(checkRem, 30000); setInterval(loadMyDay, 5 * 60000); // 일정이 바뀌어도 5분 안에 반영
  function bigNotice(text) {
    document.querySelector('.big-notice')?.remove();
    const n = el(`<div class="big-notice" role="status" aria-live="assertive"><div>${esc(text)}</div></div>`);
    const off = () => { n.classList.add('out'); setTimeout(() => n.remove(), 250); };
    n.onclick = off; document.body.append(n); setTimeout(off, 3000);
  }
  // 재촉 버튼은 마케터 계정에만. 문구(버튼 이름·보낼 메시지)는 사람마다 서버에 저장
  const isMarketer = () => !!state.dir.me && state.nudge !== false && C.PEOPLE.some(p => p.name === state.dir.me && !p.director);
  const nudgeText = () => state.nudge || { label: '🔥 원장님 재촉하기', msg: NAG_DEFAULT };
  function editNudge() {
    const t = nudgeText(), dlg = el(`<dialog class="code-dlg nudge-dlg" aria-labelledby="nuT"><form method="dialog"><h2 id="nuT">재촉 버튼 문구</h2>
      <label>버튼 이름<input name="label" maxlength="40" value="${esc(t.label)}" required></label>
      <label>원장님께 보낼 메시지 <small class="muted">원장님 창 경고·잔디 알림에 그대로 나가요</small><textarea name="msg" rows="3" maxlength="300" required>${esc(t.msg)}</textarea></label>
      <div class="tr-acts"><button type="button" data-reset>기본 문구로</button><button type="button" data-x>취소</button><button class="primary">저장</button></div></form></dialog>`);
    const f = dlg.querySelector('form'), send = async (label, msg) => { try { state.nudge = (await api.post({ action: 'nudgeTextSave', label, msg })).nudgeText; toast('재촉 문구를 바꿨어요'); dlg.close(); if (state.view === 'home') renderHome(); if (state.view === 'director') renderDirector(); } catch (e) { toast(e.message); } };
    f.onsubmit = e => { e.preventDefault(); send(f.label.value, f.msg.value); };
    dlg.querySelector('[data-reset]').onclick = () => send('', '');
    dlg.querySelector('[data-x]').onclick = () => dlg.close(); dlg.onclose = () => dlg.remove(); document.body.append(dlg); dlg.showModal(); f.label.select();
  }
  /* ---------- 알림 · 업무 요청: 오른쪽 위 종. @이름으로 요청하면 받는 사람 알림 + 그 사람 '업무 배치 예정'에 '요청·보낸사람) 내용' ---------- */
  state.notifs = { items: [], sent: [] };
  const reqPeople = () => C.PEOPLE.map(p => ({ name: p.name, label: p.director ? '원장님' : (p.label || p.name) }));
  const AUTO_FROM = '자동수집'; // Code.gs autoNotify_ 가 쓰는 보낸 사람
  const reqLabel = n => n === AUTO_FROM ? '자동화' : reqPeople().find(p => p.name === n)?.label || n;
  const trialWait = () => state.notifs.items.filter(x => x.kind === 'trial' && !x.read); // 승인 기다리는 체험단 업무
  const ago = s => { const m = Math.round((Date.now() - new Date(s)) / 6e4); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${new Date(s).getMonth() + 1}/${new Date(s).getDate()}`; };
  function paintBell() {
    const b = $('bellBtn'), n = state.notifs.items.filter(x => !x.read && x.kind !== 'done').length; b.hidden = state.revOnly || !state.dir.me; $('meBtn').hidden = b.hidden;
    const c = b.querySelector('.bell-n'); c.hidden = !n; c.textContent = n > 9 ? '9+' : n; b.classList.toggle('has', !!n); b.setAttribute('aria-label', `알림 · 업무 요청${n ? ` (읽지 않은 ${n}개)` : ''}`);
  }
  // 연반차 승인 대기 건수(승인자만): 연월차 메뉴 + 휴대폰 메뉴(☰) 버튼
  function paintLeaveBadge(n) {
    document.querySelectorAll('.leave-badge').forEach(b => { b.textContent = n; b.classList.toggle('hidden', !n); b.setAttribute('aria-label', `연반차 승인 대기 ${n}건`); });
    const c = $('menuBtn').querySelector('.bell-n'); c.hidden = !n; c.textContent = n > 9 ? '9+' : n; $('menuBtn').setAttribute('aria-label', `전체 메뉴${n ? ` (연반차 승인 대기 ${n}건)` : ''}`);
  }
  async function loadNotifs() {
    if (state.revOnly || !state.dir.me) return paintBell();
    try {
      const j = await api.get({ action: 'notifs' }, 60000), seen = new Set(state.notifs.items.map(x => x.id)), news = (j.items || []).filter(x => !x.read && !seen.has(x.id)), fresh = news.filter(x => x.kind !== 'done' && x.kind !== 'calls'), cnew = news.filter(x => x.kind === 'calls');
      const dones = (j.items || []).filter(x => !x.read && x.kind === 'done'); // 동료 업무 완료 소식: 오른쪽 위에 잠깐 → 읽음
      if (dones.length && !document.hidden) { // 창을 내렸을 땐 읽음 처리하지 않고, 돌아왔을 때 보여 준다
        dones.slice(0, 5).forEach((x, i) => setTimeout(() => peekDone(x), i * 1900)); api.post({ action: 'notifRead', ids: dones.map(x => x.id) }).catch(() => {}); dones.forEach(x => { x.read = 'shown'; }); }
      state.notifs = { items: j.items || [], sent: j.sent || [] }; paintBell(); paintLeaveBadge(+j.leaveWait || 0); if (document.querySelector('.bell-pop')) whenIdle('bellpop', paintBellPop);
      const tw = trialWait(), tnew = fresh.filter(x => x.kind === 'trial');
      if (tnew.length) { toast(`🔔 체험단 ${tw.length}건이 승인을 기다려요`, { label: '보기', ms: 8000, run: () => document.querySelector('.bell-pop') || openBellPop() }); pcNotify(`체험단 승인 대기 · ${tnew.map(x => x.text.replace(/^체험단\)\s*/, '')).join(', ')}`, 'trial-' + tnew[0].id); }
      else if (loadNotifs.ready && fresh.length) { fresh.filter(x => x.kind === 'req').slice(0, 3).forEach(x => pcNotify(`${reqLabel(x.from).replace(/님$/, '')}님이 업무를 요청했어요 · ${x.text}`, 'req-' + x.id)); toast(fresh[0].kind === 'leave' ? `🔔 ${fresh[0].text}` : `🔔 ${reqLabel(fresh[0].from).replace(/님$/, '')}님이 업무를 요청했어요${fresh.length > 1 ? ` 외 ${fresh.length - 1}건` : ''}`); if (state.view === 'daily' && state.person === state.dir.me) whenIdle('load', load); }
      if (cnew.length) { const msg = cnew[0].text + (cnew.length > 1 ? ` 외 알림 ${cnew.length - 1}개` : ''); toast(`🔔 ${msg}`, { label: '보기', ms: 8000, run: () => openCalls(cnew.map(x => x.id)) }); pcNotify(msg, 'calls-' + cnew[0].id); }
      loadNotifs.ready = true;
    } catch { return false; }
  }
  poll(() => !document.hidden || ++loadNotifs.hiddenTick % 3 === 0 ? loadNotifs() : true, 60000); loadNotifs.hiddenTick = 0; // 보일 땐 60초, 숨긴 탭은 3분마다(서버 동시 실행 여유)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadNotifs(); }); // 창을 내려도 확인(PC 알림)
  async function openCalls(ids) { // 신규 DB 알림 → 광고 콜 DB 화면. 알림은 읽음 처리
    document.querySelector('.bell-pop')?.remove(); $('bellBtn').setAttribute('aria-expanded', 'false');
    if (can('calls')) setView('calls'); else toast('광고 콜 DB 메뉴 권한이 없어요. 관리자에게 요청해 주세요');
    try { const j = await api.post({ action: 'notifRead', ids }); state.notifs = { items: j.items || [], sent: j.sent || [] }; paintBell(); } catch {}
  }
  function peekDone(x) { // 오른쪽 위에 1초 남짓 떴다가 사라지는 완료 소식
    const n = el(`<div class="done-peek" role="status"><b><span aria-hidden="true">✓</span> ${esc(x.from === AUTO_FROM ? '자동화 작업' : reqLabel(x.from).replace(/님$/, '') + '님')} 완료</b><span>${esc(x.text.replace(CAT_RE, ''))}</span></div>`);
    document.body.append(n); requestAnimationFrame(() => n.classList.add('in')); setTimeout(() => { n.classList.remove('in'); setTimeout(() => n.remove(), 300); }, 1600);
  }
  // 내가 업무를 완료하면 동료에게 알림(종 안 토글로 끄고 켬, 기본 켬)
  const doneShare = () => { try { return localStorage.notifyDone !== '0'; } catch { return true; } };
  function shareDone(r) {
    if (!doneShare() || !state.dir.me || state.person !== state.dir.me) return; // 내 보고서(원장님은 워크시트)의 업무만
    api.post({ action: 'notify', kind: 'done', text: String(r.text || '').slice(0, 200), fromLabel: reqLabel(state.dir.me) }).catch(() => {});
  }
  $('meBtn').onclick = () => setView('me');
  $('bellBtn').onclick = () => { const open = document.querySelector('.bell-pop'); if (open) { open.remove(); $('bellBtn').setAttribute('aria-expanded', 'false'); } else openBellPop(); };
  function openBellPop() {
    const pop = el('<div class="bell-pop" role="dialog" aria-label="알림 · 업무 요청"></div>'); document.body.append(pop); $('bellBtn').setAttribute('aria-expanded', 'true');
    state.bellTab = state.bellTab || 'in'; paintBellPop();
    const off = e => { if (!pop.contains(e.target) && !$('bellBtn').contains(e.target)) { pop.remove(); $('bellBtn').setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', off, true); } };
    setTimeout(() => addEventListener('pointerdown', off, true), 0); pop.onkeydown = e => { if (e.key === 'Escape') { pop.remove(); $('bellBtn').focus(); } };
    loadNotifs(); pop.querySelector('textarea')?.focus();
  }
  function paintBellPop() {
    const pop = document.querySelector('.bell-pop'); if (!pop) return;
    const keep = pop.querySelector('textarea')?.value || '', picked = new Set([...pop.querySelectorAll('.bp-to [aria-pressed=true]')].map(b => b.dataset.n));
    const others = reqPeople().filter(p => p.name !== state.dir.me), wait = trialWait(), unread = state.notifs.items.filter(x => !x.read && x.kind !== 'done').length - wait.length, tab = state.bellTab;
    const list = tab === 'in' ? state.notifs.items.filter(x => x.kind !== 'done' && !wait.includes(x)) : tab === 'done' ? state.notifs.items.filter(x => x.kind === 'done') : state.notifs.sent;
    pop.innerHTML = `<div class="bp-head"><b>알림 · 업무 요청</b>${unread ? `<button type="button" class="bp-all">모두 읽음</button>` : ''}</div>
      ${wait.length ? `<section class="bp-trial" aria-label="체험단 승인 대기"><h3>체험단 승인 대기 <i>${wait.length}</i></h3><ul>${wait.map(x => `<li data-id="${esc(x.id)}"><p>${esc(x.text)}</p><div><button type="button" data-keep>그대로 두기</button><button type="button" class="primary" data-ok>승인</button></div></li>`).join('')}</ul><small>승인하면 변동업무 선순위 맨 위로 올라가요</small></section>` : ''}
      <label class="bp-share"><span><span aria-hidden="true">✓</span> 업무를 완료하면 동료에게 알리기</span><input type="checkbox" role="switch"${doneShare() ? ' checked' : ''}><i aria-hidden="true"></i></label>
      <form class="bp-new"><div class="bp-to" role="group" aria-label="받는 사람">${others.map(p => `<button type="button" data-n="${esc(p.name)}" aria-pressed="${picked.has(p.name)}">@${esc(p.label)}</button>`).join('')}</div>
        <div class="bp-text"><textarea rows="2" maxlength="300" placeholder="@써니 블로그 원고 검수 부탁해요 (받는 사람을 누르거나 @이름)" aria-label="요청 내용"></textarea><div class="bp-suggest" hidden></div></div>
        <div class="bp-send"><small>받는 사람의 「업무 배치 예정」에 자동으로 들어가요</small><button class="primary">요청 보내기</button></div></form>
      <div class="bp-tabs" role="tablist"><button type="button" role="tab" data-t="in" aria-selected="${tab === 'in'}">받은 요청${unread ? ` <i>${unread}</i>` : ''}</button><button type="button" role="tab" data-t="out" aria-selected="${tab === 'out'}">보낸 요청</button><button type="button" role="tab" data-t="done" aria-selected="${tab === 'done'}">완료 소식</button></div>
      <ul class="bp-list">${list.map(x => `<li class="${tab === 'in' && !x.read ? 'unread' : ''}" data-id="${esc(x.id)}"><div><b>${esc(tab === 'done' ? '✓ ' + reqLabel(x.from) + ' 완료' : tab === 'in' ? reqLabel(x.from) + ' → 나' : '나 → ' + reqLabel(x.to))}</b><small>${ago(x.at)}${tab === 'out' ? (x.read ? ' · 확인함' : ' · 아직 안 읽음') : ''}</small></div><p>${esc(x.text)}</p></li>`).join('') || `<li class="bp-empty">${tab === 'in' ? '받은 요청이 없어요' : tab === 'done' ? '동료의 완료 소식이 아직 없어요' : '보낸 요청이 없어요'}</li>`}</ul>`;
    const ta = pop.querySelector('textarea'), sug = pop.querySelector('.bp-suggest'); ta.value = keep;
    const sync = () => { const t = ta.value; pop.querySelectorAll('.bp-to button').forEach(b => { if (t.includes('@' + reqLabel(b.dataset.n))) b.setAttribute('aria-pressed', 'true'); }); };
    pop.querySelectorAll('.bp-to button').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
    ta.oninput = () => { sync(); const m = ta.value.slice(0, ta.selectionStart).match(/@([^\s@]*)$/), hits = m ? others.filter(p => p.label.startsWith(m[1])) : [];
      sug.hidden = !hits.length; sug.innerHTML = hits.map(p => `<button type="button" data-l="${esc(p.label)}">@${esc(p.label)}</button>`).join(''); };
    sug.onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; const pos = ta.selectionStart, start = ta.value.slice(0, pos).lastIndexOf('@'); ta.setRangeText('@' + b.dataset.l + ' ', start, pos, 'end'); sug.hidden = true; ta.focus(); sync(); };
    ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); pop.querySelector('.bp-new').requestSubmit(); } };
    pop.querySelector('.bp-new').onsubmit = async e => { e.preventDefault(); sync();
      const to = [...pop.querySelectorAll('.bp-to [aria-pressed=true]')].map(b => b.dataset.n), text = ta.value.replace(/@\S+\s?/g, m => reqPeople().some(p => '@' + p.label === m.trim()) ? '' : m).trim();
      if (!to.length) return toast('받는 사람을 골라 주세요'); if (!text) return toast('요청 내용을 적어 주세요');
      const btn = pop.querySelector('.bp-send .primary'); btn.disabled = true;
      try { await api.post({ action: 'notify', to, text, fromLabel: reqLabel(state.dir.me) }); toast(`${to.map(n => reqLabel(n).replace(/님$/, '') + '님').join(', ')}께 요청했어요 · 업무 배치 예정에 들어갔어요`); ta.value = ''; pop.querySelectorAll('.bp-to button').forEach(b => b.setAttribute('aria-pressed', 'false')); state.bellTab = 'out'; await loadNotifs(); if (to.includes(state.person)) load(); }
      catch (err) { toast('요청 실패: ' + err.message); } btn.disabled = false; };
    pop.querySelector('.bp-trial ul')?.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return;
      const li = b.closest('li'), keep = 'keep' in b.dataset; li.querySelectorAll('button').forEach(x => { x.disabled = true; }); const t = toast.busy(keep ? '알림을 정리하는 중' : '선순위로 옮기는 중');
      try { const j = await api.post({ action: 'trialApprove', id: li.dataset.id, keep }); state.notifs = { items: j.items || [], sent: j.sent || [] }; paintBell(); paintBellPop();
        t.done(keep ? '후순위에 그대로 뒀어요' : j.moved ? '변동업무 선순위 맨 위에 넣었어요' : '이미 끝났거나 지운 업무라 알림만 정리했어요'); if (j.moved && state.person === state.dir.me) load(); }
      catch (err) { t.fail('승인 실패: ' + err.message); li.querySelectorAll('button').forEach(x => { x.disabled = false; }); } });
    pop.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { state.bellTab = b.dataset.t; paintBellPop(); });
    pop.querySelector('.bp-share input').onchange = e => { try { localStorage.notifyDone = e.target.checked ? '1' : '0'; } catch {} toast(e.target.checked ? '업무를 완료하면 동료에게 알려요' : '완료 알림을 껐어요'); };
    pop.querySelector('.bp-all')?.addEventListener('click', async () => { try { const j = await api.post({ action: 'notifRead', all: true }); state.notifs = { items: j.items || [], sent: j.sent || [] }; paintBell(); paintBellPop(); } catch (e) { toast(e.message); } });
    pop.querySelector('.bp-list').onclick = async e => { const li = e.target.closest('li[data-id]'); if (!li || tab !== 'in') return; const x = state.notifs.items.find(y => y.id === li.dataset.id);
      if (x?.kind === 'calls') return openCalls([x.id]);
      if (x && !x.read) { try { const j = await api.post({ action: 'notifRead', ids: [x.id] }); state.notifs = { items: j.items || [], sent: j.sent || [] }; paintBell(); } catch {} }
      pop.remove(); if (x?.kind === 'leave') return setView('hospital'); const mine = C.PEOPLE.find(p => p.name === state.dir.me); // 내 보고서 오늘로
      if (mine?.director) { openDirSheet(); } else if (mine) { state.person = mine.name; state.dayAnchor = ''; state.sel = null; state.rows = []; setView('daily'); load(); }
      setTimeout(() => document.querySelector(x?.kind === 'trial' ? '#sec-변동업무' : `#sec-배치예정, #sec-dlist`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 900); };
  }
  // 새 버전 알림: 10분마다(그리고 창으로 돌아올 때) 배포된 index.html 의 버전을 확인해, 지금 열린 화면보다 새것이면 새로고침 안내
  const myVer = (document.querySelector('script[src*="app.js?v="]')?.getAttribute('src') || '').split('v=')[1] || '';
  async function checkVersion() {
    if (!myVer || document.querySelector('.ver-bar')) return;
    try { const html = await (await fetch('index.html?_=' + Date.now(), { cache: 'no-store' })).text(), v = (html.match(/app\.js\?v=(\d+)/) || [])[1];
      if (v && v > myVer) { const b = el('<div class="ver-bar" role="status">대시보드가 업데이트됐어요 <button type="button" class="primary">새로고침</button></div>'); b.querySelector('button').onclick = () => { window.MemoHub?.leave?.(); location.reload(); }; document.body.append(b); } } catch {}
  }
  setInterval(() => { if (!document.hidden) checkVersion(); }, 600000); addEventListener('focus', checkVersion);
  async function nudgeBoss() {
    try { await api.post({ action: 'nudge' }); bigNotice('원장님을 재촉 했습니다! ✅'); } catch (e) { toast(e.message); }
  }
  /* ---------- 사이드바 대메뉴 순서 편집: 편집 버튼을 켜고 손잡이를 끌어 위아래로 ---------- */
  const navGroups = () => [...document.querySelectorAll('.nav > button[data-view]')];
  // 접힌 레일(아이콘만)에서도 이름이 보이게: 마우스를 올리면 메뉴 이름
  document.querySelectorAll('.nav > button[data-view]').forEach(b => { const t = b.textContent.trim().replace(/\d+$/, ''); b.title = t; if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', t); });
  function applyNavOrder() {
    let order = []; try { order = JSON.parse(localStorage.navOrder || '[]'); } catch {}
    const nav = document.querySelector('.nav');
    order.forEach(v => { // 같은 묶음(병원·마케팅·고객케어팀·간호팀) 안에서만 순서를 바꾼다
      const b = nav.querySelector(`:scope > button[data-view="${v}"]`); if (!b) return; const sub = b.nextElementSibling?.classList.contains('subnav') ? b.nextElementSibling : null;
      const next = nav.querySelector(`.nav-cat[data-cat="${b.dataset.cat}"] ~ .nav-cat`); nav.insertBefore(b, next); if (sub) nav.insertBefore(sub, next);
    });
    navCats();
  }
  // 묶음 머리글: 보이는 메뉴가 하나도 없으면 머리글도 숨김
  function navCats() {
    const nav = document.querySelector('.nav'), ed = nav.classList.contains('editing');
    nav.querySelectorAll('.nav-cat').forEach(h => { h.hidden = ![...nav.querySelectorAll(`:scope > button[data-cat="${h.dataset.cat}"]`)].some(b => !b.classList.contains('perm-off') && (ed || !b.classList.contains('opt-off'))); });
  }
  function saveNavOrder() { try { localStorage.navOrder = JSON.stringify(navGroups().map(b => b.dataset.view)); } catch {} }
  $('navEdit').onclick = () => {
    const on = document.querySelector('.nav').classList.toggle('editing');
    navCats(); $('navEdit').setAttribute('aria-pressed', on); $('navEdit').textContent = on ? '편집 완료' : '메뉴 순서 편집';
    navGroups().forEach(b => {
      b.querySelector('.nav-grip')?.remove();
      if (!on) return;
      const g = el(`<span class="nav-grip" role="button" tabindex="0" aria-label="${b.textContent.trim()} 순서 이동 (끌거나 ↑↓)">${icon('drag', 16)}</span>`);
      g.onpointerdown = e => {
        e.preventDefault(); e.stopPropagation(); b.classList.add('nav-lift'); dragOn(true);
        const move = ev => {
          const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.nav > button[data-view]');
          if (!over || over === b || over.dataset.cat !== b.dataset.cat) return;
          const nav = b.parentNode, sub = b.nextElementSibling?.classList.contains('subnav') ? b.nextElementSibling : null, r = over.getBoundingClientRect();
          const before = ev.clientY < r.top + r.height / 2, anchor = before ? over : (over.nextElementSibling?.classList.contains('subnav') ? over.nextElementSibling : over).nextSibling;
          nav.insertBefore(b, anchor); if (sub) nav.insertBefore(sub, b.nextSibling);
        };
        const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); b.classList.remove('nav-lift'); dragOn(false); saveNavOrder(); };
        addEventListener('pointermove', move); addEventListener('pointerup', up);
      };
      g.onclick = e => e.stopPropagation();
      g.onkeydown = e => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault(); const list = navGroups(), i = list.indexOf(b), t = list[i + (e.key === 'ArrowUp' ? -1 : 1)]; if (!t || t.dataset.cat !== b.dataset.cat) return;
        const nav = b.parentNode, sub = b.nextElementSibling?.classList.contains('subnav') ? b.nextElementSibling : null;
        if (e.key === 'ArrowUp') nav.insertBefore(b, t); else nav.insertBefore(b, (t.nextElementSibling?.classList.contains('subnav') ? t.nextElementSibling : t).nextSibling);
        if (sub) nav.insertBefore(sub, b.nextSibling); saveNavOrder(); g.focus();
      };
      b.prepend(g);
      if (b.dataset.view === 'memo') { const t = el('<span class="nav-opt" role="button" tabindex="0"></span>'); t.onclick = e => { e.stopPropagation(); try { localStorage.memoMenu = memoOn() ? '0' : '1'; } catch {} applyMemo(); }; t.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.click(); } }; b.append(t); }
    });
    if (!on) document.querySelectorAll('.nav-opt').forEach(t => t.remove()); applyMemo();
  };
  applyNavOrder();
  // 잔디 링크는 사이드바에서 제거됨

  load();
  setView(location.hash === '#notice' ? 'notice' : 'clinic'); // 잔디 공지 알림 링크(#notice)는 원내 공지로 바로
  if (location.hash === '#memo') { // 윈도우 단축키(바로 가기)로 여는 메모 전용 창
    document.body.classList.add('memo-only'); document.title = '메모 · 회의록'; hub('MemoHub').then(h => h?.toggle());
  }
})();
