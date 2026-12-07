// 오버타임 · 오프표(연차): 원래 엑셀 양식(구글 시트로 옮긴 것)을 그대로 그려 보고·입력하고, 입력된 그대로 .xlsx 로 내려받기
// 오버타임: 마케팅팀 외 전 직원 보기 · 수정은 차가영 실장님만 / 오프표: 전 직원 입력 · 입력·수정 기록은 관리자만
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => window.toast?.(m);
  const call = async body => {
    const s = S[body.kind];
    const mutates = !['load', 'download', 'log'].includes(body.op);
    if (mutates) { s.epoch++; s.writing++; }
    const code = localStorage.accessCode || '';
    try {
      const j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ code, action: 'xsheet', ...body }) })).json();
      if (code !== localStorage.accessCode || S[body.kind] !== s) throw new DOMException('Session changed', 'AbortError');
      if (j.error) { if (j.error === 'unauthorized') window.XsApp?.authError?.(j); throw new Error(j.error); }
      return j;
    } finally { if (mutates) { s.writing--; s.epoch++; s.updated.clear(); } }
  };
  const colName = c => { let s = ''; c++; while (c) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26; } return s; };
  const KINDS = {
    overtime: { title: '오버타임', host: 'overtimeHub', sub: '월별 초과 근무(분)', ro: '보기 전용이에요. 수정 권한은 관리자가 설정 → 메뉴 권한에서 줄 수 있어요.' },
    offsheet: { title: '오프표 · 연차', host: 'offsheetHub', sub: '월별 휴무 · 칸을 눌러 입력해요', ro: '보기 전용이에요. 수정 권한은 관리자가 설정 → 메뉴 권한에서 줄 수 있어요.' },
  };
  const empty = () => ({ d: null, grid: Object.create(null), tab: '', err: '', log: null, logOpen: false, at: 0,
    epoch: 0, writing: 0, flights: new Map(), updated: new Map() });
  const S = Object.fromEntries(Object.keys(KINDS).map(k => [k, empty()])), TTL = 60000;
  const hostOf = k => document.getElementById(KINDS[k].host);
  const visible = k => { const h = hostOf(k); return h && !h.closest('.hidden'); };
  const canRead = k => !!localStorage.accessCode && (window.XsApp?.canRead?.(k) ?? false);
  const editorOpen = k => !!document.querySelector('.xn-pop,.xs-pop,.xs-saving,.xn-inline') || !!hostOf(k)?.querySelector('.xn-wrap input,.xs-wrap input,.xs-clip');
  const changedGrid = (a, b) => !a || ['name','rows','cols','part','v','f','s','m','w','n'].some(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const meta = ({ grid, ...rest }) => rest;
  function read(kind, tab, { partial = false, force = false } = {}) {
    if (!canRead(kind)) return Promise.resolve(null);
    const s = S[kind], key = JSON.stringify([tab, partial, force]), code = localStorage.accessCode, epoch = s.epoch;
    const pending = s.flights.get(key); if (pending) return pending;
    const request = call({ kind, op: 'load', tab, fresh: force, part: partial ? 'month' : '' }).then(j => {
      if (S[kind] !== s || epoch !== s.epoch || code !== localStorage.accessCode || !canRead(kind)) return null;
      return j;
    }).finally(() => { if (s.flights.get(key) === request) s.flights.delete(key); });
    s.flights.set(key, request); return request;
  }
  function accept(kind, j, { select = false } = {}) {
    const s = S[kind], g = j.grid, prev = s.d, old = g && s.grid[g.name];
    if (s.writing || s.qn || editorOpen(kind)) return false; // 읽은 응답으로 입력 중인 셀을 교체하지 않는다
    if (g && !(g.part && old && !old.part)) {
      if (changedGrid(old, g)) {
        s.grid[g.name] = g;
        if (/연차/.test(g.name)) Object.values(s.grid).forEach(x => delete x._lm);
      }
      s.updated.set(g.name, Date.now());
    }
    if (select) { s.d = meta(j); s.at = Date.now(); if (g) s.tab = g.name; }
    return (prev !== s.d && JSON.stringify(prev) !== JSON.stringify(s.d)) || (!!g && old !== s.grid[g.name]);
  }
  function continueYear(kind, tab) {
    const s = S[kind];
    clearTimeout(s.yearTimer);
    s.yearTimer = setTimeout(async () => {
      if (S[kind] !== s || s.tab !== tab || !visible(kind) || !s.grid[tab]?.part || !canRead(kind)) return;
      if (s.qn || s.writing || editorOpen(kind)) return continueYear(kind, tab);
      // 첫 표를 그린 뒤 나머지 달을 읽는다. 연차 탭을 먼저 눌렀으면 이 요청은 시작하지 않는다.
      try {
        const j = await read(kind, tab);
        if (j && accept(kind, j) && s.tab === tab) paint(kind);
        if (s.tab === tab && s.grid[tab]?.part) continueYear(kind, tab);
      }
      catch { if (S[kind] !== s || s.tab !== tab || !s.grid[tab]?.part) return;
        const label = hostOf(kind)?.querySelector('.xn-more'); if (label) label.textContent = '다른 달은 새로고침으로 다시 불러올 수 있어요'; }
    }, kind === 'offsheet' ? 450 : 100);
  }
  function load(kind, tab = '', fresh = false) {
    const s = S[kind];
    if (!canRead(kind)) return Promise.resolve();
    const key = JSON.stringify([tab, fresh]); if (s.loadingKey === key && s.loadingTask) return s.loadingTask;
    const run = s.run = (s.run || 0) + 1;
    const old = s.grid[tab], partial = !fresh && !s.raw && (!old || old.part) && !/연차|대휴/.test(tab);
    s.loadingKey = key; s.loading = true; s.err = '';
    const task = (async () => {
      const current = () => S[kind] === s && s.run === run && s.tab === tab && canRead(kind);
      try {
        const j = await read(kind, tab, { partial, force: fresh }); if (!j || !current()) return;
        const change = accept(kind, j, { select: true });
        s.loading = false;
        if (!old || change || !hostOf(kind)?.querySelector('.xs-panel')) { s.anim = !old; s.jump = !old; paint(kind); }
        if (s.grid[s.tab]?.part) continueYear(kind, s.tab);
      } catch (e) {
        if (!current()) return;
        s.loading = false; s.err = e.message;
        if (old && visible(kind)) (window.toast.err || toast)('표를 갱신하지 못했어요. 기존 표를 표시합니다.');
        else paint(kind);
      } finally { if (S[kind] === s && s.run === run) { s.loading = false; s.loadingTask = null; } }
    })();
    s.loadingTask = task; return task;
  }

  function paint(kind) {
    const K = KINDS[kind], s = S[kind], host = document.getElementById(K.host); if (!host || !visible(kind) || !canRead(kind)) return;
    const d = s.d, head = `<header class="lv-head"><div><h1>${K.title}</h1><p>${K.sub}</p></div>`;
    host.dataset.sheetTab = s.tab;
    if (!d) { host.innerHTML = head + '</header>' + (s.err ? `<p class="muted">${esc(s.err)} <button type="button" class="xs-retry">다시 시도</button></p>` : window.SKEL(8)); const retry = host.querySelector('.xs-retry'); if (retry) retry.onclick = () => load(kind, s.tab); return; }
    if (!d.ready) {
      host.innerHTML = head + `</header><section class="lv-panel xs-empty">${d.up ? `<h2>처음 한 번, 원래 엑셀 파일을 올려 주세요</h2><p class="muted">올린 파일이 구글 시트로 바뀌어 저장되고, 이 화면에 같은 모양으로 보여요. 직원 정보가 있어 서버(구글 시트)에만 두고 공개 저장소에는 남기지 않아요.</p><label class="primary xs-up">엑셀 파일 고르기<input type="file" accept=".xlsx,.xls" hidden></label>` : '<p class="muted">관리자가 양식을 올리면 여기서 볼 수 있어요.</p>'}</section>`;
      wireUpload(kind, host); return;
    }
    const g = s.grid[s.tab], nice = g && !s.raw ? niceHtml(kind, s, g, d.canEdit) : '';
    const ow = host.querySelector('.xs-wrap,.xn-wrap'), keep = ow?.dataset.tab === s.tab ? [ow.scrollTop, ow.scrollLeft] : null;
    host.innerHTML = head + `<span class="sk-acts">${d.mgr ? '<button type="button" class="tc-refresh xs-logbtn" aria-expanded="' + s.logOpen + '">히스토리</button>' : ''}${d.mgr ? '<button type="button" class="tc-refresh xs-dl"><i class="xs-spin" aria-hidden="true"></i><span>엑셀 내려받기</span></button>' : ''}<details class="xs-more"><summary class="tc-refresh" aria-label="더 보기">⋯</summary><div class="xs-menu"><button type="button" class="xs-reload">${s.loading ? '불러오는 중…' : '새로고침'}</button>${d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">원본 구글 시트 ↗</a>` : ''}${d.up ? '<label>엑셀 양식 다시 올리기<input type="file" accept=".xlsx,.xls" hidden></label>' : ''}</div></details></span></header>
      ${s.logOpen ? `<section class="lv-panel lv-log xs-log"><h2>히스토리 <small>누가 언제 입력·수정했는지 · 최근 300건 · 관리자만</small></h2><div class="xs-log-body">${logHtml(s.log)}</div></section>` : ''}
      <section class="lv-panel xs-panel"><div class="xs-tools"><div class="tr-tabs" role="tablist" aria-label="탭">${(d.tabs || []).map(t => `<button type="button" role="tab" data-tab="${esc(t)}" aria-selected="${t === s.tab}">${esc(/^20\d\d$/.test(t) ? t + '년' : t.replace(/^(20\d\d)(\S+)$/, '$1 $2'))}</button>`).join('')}</div>
        <span class="xs-sv muted" aria-live="polite"></span>${d.canEdit ? `<span class="xs-fills" role="group" aria-label="칸 색"><button type="button" data-fill="r" class="xs-fill r">빨강</button><button type="button" data-fill="g" class="xs-fill g">초록</button><button type="button" data-fill="y" class="xs-fill y">노랑</button><button type="button" data-fill="" class="xs-fill">색 없음</button>${s.raw || !nice ? '<button type="button" data-merge="1" class="xs-fill">셀 합치기</button><button type="button" data-merge="0" class="xs-fill">합치기 풀기</button>' : ''}</span>` : ''}<button type="button" class="xn-raw" aria-pressed="${!!s.raw || !nice}">${s.raw || !nice ? '간단히 보기' : '엑셀 모양으로 보기'}</button></div>
        ${!nice ? `<div class="xs-wrap" data-tab="${esc(s.tab)}" tabindex="0" aria-label="${esc(K.title)} ${esc(s.tab)} 표">${g ? gridHtml(g, d.canEdit) : s.err ? `<p class="muted">${esc(s.err)} <button type="button" class="xs-retry">다시 시도</button></p>` : window.SKEL(8)}</div>` : `<div class="xn-body${s.anim ? ' xn-enter' : ''}">${nice}</div>`}
        <p class="muted xs-note">${d.canEdit && kind === 'overtime' ? '<b>입력</b>: 칸을 누르면 바로 입력 · 분(예: 30) 또는 퇴근 시각 4자리(2130 → 21:30, 기준 퇴근과의 차이를 분으로 계산) · <b>더블클릭</b> = 출근 시각(늦으면 지각 빨강, 일찍이면 초록, 비고 칸에 자동 기록) · ' + (nice ? '오른쪽 클릭 = 색 · ' : '오른쪽 클릭 = 메모 · ') + '기준: 마케팅팀 09:00~19:00(토요일 미출근), 그 외 10:15~20:30, 토요일 16:30 퇴근. ' : ''}${d.canEdit ? (nice ? '칸을 누르면 입력 창이 열려요(방향키·Tab 이동, 바로 타자 가능). 원래 엑셀 칸에 그대로 저장돼요.' : (matchMedia('(pointer:coarse)').matches ? '칸을 누르면 바로 입력돼요. 길게 누르면 메모. ' : '엑셀처럼: 칸 고르고 바로 타자 · =SUM(C3:E3) 같은 수식 · Ctrl+D 아래로·Ctrl+R 오른쪽으로 채우기 · 셀 합치기 버튼 · F2 고치기 · 방향키·Tab·Enter 이동 · Shift+방향키·끌기로 여러 칸 · Ctrl+C/V 복사·붙여넣기 · Delete 지우기 · ' + (kind === 'overtime' ? '오른쪽 클릭' : '더블클릭') + ' 메모 · 머리글 끝을 끌어 칸 너비. ') + '회색 합계 칸은 자동 계산이에요.') : esc(K.ro)}</p></section>${kind === 'overtime' && d.mgr && g && !s.raw ? otStatsHtml(s, g) : ''}`;
    s.anim = false; host.querySelector('.xs-panel')?.classList.toggle('is-loading', !!s.loading);
    const retry = host.querySelector('.xs-retry'); if (retry) retry.onclick = () => load(kind, s.tab);
    const table = host.querySelector('.xs-wrap,.xn-wrap'); if (table) table.dataset.tab = s.tab;
    wire(kind, host); wireNice(kind, host); wireStats(kind, host); sv(kind);
    if (nice) { const mc = host.querySelector('.xn-months'), on = mc?.querySelector('[aria-selected=true]'); if (on) mc.scrollLeft = on.offsetLeft - mc.clientWidth / 2 + on.offsetWidth / 2;
      const w = host.querySelector('.xn-wrap'), td = w?.querySelector('thead th.tdy'); if (td && w.scrollWidth > w.clientWidth) w.scrollLeft = Math.max(0, td.offsetLeft - 120); }
    const rb = host.querySelector('.xn-raw'); if (rb) rb.onclick = () => { s.raw = !s.raw; s.jump = true; paint(kind); };
    if (keep && !s.jump) { const w = host.querySelector('.xs-wrap,.xn-wrap'); if (w) { w.scrollTop = keep[0]; w.scrollLeft = keep[1]; } }
    if (g && s.jump) { s.jump = false; jumpToMonth(host, g); }
  }
  const logHtml = log => !log ? window.SKEL(5) : `<div class="lv-table-wrap"><table class="lv-table lv-logt"><thead><tr><th scope="col">시각</th><th scope="col">탭</th><th scope="col">위치</th><th scope="col">이전</th><th scope="col">이후</th><th scope="col">입력한 사람</th></tr></thead><tbody>${log.map(x => `<tr><td>${esc(x.at.slice(5, 16).replace('-', '/'))}</td><td>${esc(x.tab)}</td><td>${esc(x.label || x.a1)} <small class="muted">${esc(x.a1)}</small></td><td>${x.was ? esc(x.was) : '<span class="muted">빈칸</span>'}</td><td>${x.v ? `<b>${esc(x.v)}</b>` : '<span class="lg-act del">지움</span>'}</td><td>${esc(window.staffLabel?.(x.by) || x.by)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">아직 기록이 없어요. 이제부터 입력·수정이 여기 쌓여요.</td></tr>'}</tbody></table></div>`;

  function gridHtml(g, canEdit) {
    const F = new Set(g.f), cover = new Set(), span = {}, dm = dayMarks(g), out = {};
    if (S.overtime.grid[g.name] === g) blocks(g).forEach(b => b.people.forEach(p => { if (gone(p.name)) { const c = g.v[p.r].findIndex(x => String(x).trim() === p.name); if (c >= 0) out[p.r + ',' + c] = 1; } }));
    g.m.forEach(([r, c, rs, cs]) => { span[r + ',' + c] = [rs, cs]; for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) if (i || j) cover.add((r + i) + ',' + (c + j)); });
    // 칸 너비 = 시트 너비와 글자에 맞춘 너비 중 큰 쪽(원본 너비가 좁아 '1…'·'연…'로 잘리던 것). 긴 글은 72px에서 멈추고 …
    const tw = t => [...String(t).trim()].reduce((a, ch) => a + (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/.test(ch) ? 12 : 7.5), 0), fit = g.w.map((_, c) => tw(colName(c)) + 12);
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) { const k = r + ',' + c, v = g.v[r][c]; if (v !== '' && v != null && !span[k] && !cover.has(k)) fit[c] = Math.max(fit[c], out[k] ? tw(v) + 40 : Math.min(72, tw(v) + 12)); }
    const cw = g.w.map((w, c) => Math.max(18, Math.round(w * 0.9), Math.ceil(fit[c]))); // 표 폭 = 칸 너비 합(긴 글자가 칸을 늘리지 않게)
    let h = `<table class="xs-grid" style="width:${34 + cw.reduce((a, b) => a + b, 0)}px"><colgroup><col class="xs-rh">${cw.map(w => `<col style="width:${w}px">`).join('')}</colgroup><thead><tr><th></th>${g.w.map((_, c) => `<th scope="col" data-col="${c}">${colName(c)}${canEdit ? '<i class="xs-rsz" aria-hidden="true"></i>' : ''}</th>`).join('')}</tr></thead><tbody>`;
    for (let r = 0; r < g.rows; r++) {
      h += `<tr><th scope="row">${r + 1}</th>`;
      for (let c = 0; c < g.cols; c++) {
        const k = r + ',' + c; if (cover.has(k)) continue;
        const st = g.s[k], sp = span[k], f = F.has(k), v = g.v[r][c], lg = sp && sp[1] > 3 && String(v).length > 12;
        const nt = (g.n || {})[k] || '', css = st ? `${st[0] ? `background-color:${st[0]};` : ''}${st[1] ? `color:${st[1]};` : ''}${st[2] ? 'font-weight:700;' : ''}${st[3] ? `text-align:${st[3]};` : ''}` : '';
        h += `<td data-r="${r}" data-c="${c}"${sp ? ` rowspan="${sp[0]}" colspan="${sp[1]}"` : ''}${css ? ` style="${css}"` : ''}${nt || String(v).length > 12 ? ` title="${esc(nt || v)}"` : ''} tabindex="-1" class="${f ? 'xs-f' : canEdit ? 'xs-e' : ''}${/^-\d/.test(v) ? ' xs-neg' : ''}${lg ? ' xs-long' : ''}${nt ? ' xs-note' : ''}${dm[k] ? ' xs-' + dm[k] : ''}${out[k] ? ' xs-gone' : ''}">${lg ? `<span>${esc(v)}</span>` : esc(v)}</td>`;
      }
      h += '</tr>';
    }
    return h + '</tbody></table>';
  }
  // 이번 달 블록으로 스크롤(오프표 '2026.12월', 오버타임 '12/1')
  function jumpToMonth(host, g) {
    const m = new Date(Date.now() + 9 * 36e5).getUTCMonth() + 1, re = new RegExp(`(^|\\.|\\s)${m}\\s*월$|^${m}/1$`);
    for (let r = 0; r < g.rows; r++) if (g.v[r].some(v => re.test(String(v).trim()))) { const wrap = host.querySelector('.xs-wrap'), tr = wrap?.querySelectorAll('tbody tr')[r]; if (tr) wrap.scrollTop = Math.max(0, tr.offsetTop - 40); return; }
  }
  // 기록에 남길 위치 이름: 그 행의 이름 칸 + 위쪽 머리줄(날짜)
  function cellLabel(g, r, c) {
    const nameOf = rr => (g.v[rr] || []).slice(0, Math.min(3, c)).map(x => String(x).trim()).find(x => x && !/^\d+$/.test(x)) || '';
    const who = nameOf(r); let hd = '';
    for (let rr = r - 1; rr >= 0; rr--) { const v = String(g.v[rr][c] || '').trim(), nm = nameOf(rr); if (v && (!nm || /\d+\s*월|이름/.test(nm))) { hd = [/\d+\s*월/.test(nm) ? nm : '', v].filter(Boolean).join(' '); break; } }
    return [hd, who].filter(Boolean).join(' · ');
  }
  function wire(kind, host) {
    const s = S[kind];
    host.querySelector('.xs-reload').onclick = () => { host.querySelector('.xs-more')?.removeAttribute('open'); s.epoch++; s.updated.clear(); s.flights.clear(); s.loadingKey = null; load(kind, s.tab, true); };
    host.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { clearTimeout(s.yearTimer); s.tab = b.dataset.tab; s.err = ''; s.jump = true; paint(kind); if (!s.grid[s.tab] || Date.now() - (s.updated.get(s.tab) || 0) > TTL) load(kind, s.tab); else if (s.grid[s.tab].part) continueYear(kind, s.tab); });
    const dl = host.querySelector('.xs-dl'); if (dl) dl.onclick = async e => {
      const b = e.currentTarget; if (b.classList.contains('is-busy')) return; b.classList.add('is-busy'); b.querySelector('span').textContent = '만드는 중…';
      const bz = window.toast.busy ? window.toast.busy('엑셀 파일을 만드는 중이에요…') : null;
      try { const j = await call({ kind, op: 'download' }); bz?.update('내려받는 중…'); const bin = atob(j.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = j.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4e3); bz ? bz.done(`${j.name} 내려받았어요`) : toast('엑셀 파일을 내려받았어요'); }
      catch (er) { bz ? bz.fail(er.message) : toast(er.message); }
      b.classList.remove('is-busy'); b.querySelector('span').textContent = '엑셀 내려받기';
    };
    const lb = host.querySelector('.xs-logbtn'); if (lb) lb.onclick = async () => { s.logOpen = !s.logOpen; if (s.logOpen) { s.log = null; paint(kind); try { s.log = (await call({ kind, op: 'log' })).log; } catch (er) { toast(er.message); s.log = []; } } paint(kind); };
    wireUpload(kind, host);
    const g = s.grid[s.tab], wrap = host.querySelector('.xs-wrap'); if (!g || !wrap) return;
    const ed = s.d.canEdit, touch = matchMedia('(pointer:coarse)').matches;
    // 여러 칸 고르기(엑셀처럼): Shift+방향키·Shift+클릭·끌기. sel = 시작 칸 a ~ 끝 칸 b
    const sel = wrap._sel = wrap._sel || {}, at = td => ({ r: +td.dataset.r, c: +td.dataset.c, r2: +td.dataset.r + td.rowSpan - 1, c2: +td.dataset.c + td.colSpan - 1 });
    const box = () => !sel.a ? null : { r1: Math.min(sel.a.r, sel.b.r), r2: Math.max(sel.a.r2, sel.b.r2), c1: Math.min(sel.a.c, sel.b.c), c2: Math.max(sel.a.c2, sel.b.c2) };
    const cellsIn = bx => { const out = [], trs = wrap.querySelectorAll('tbody tr'); for (let r = bx.r1; r <= bx.r2; r++) for (const x of trs[r]?.children || []) { const c = +x.dataset.c; if (x.dataset.r != null && c >= bx.c1 && c <= bx.c2) out.push(x); } return out; };
    const paintSel = () => { wrap.querySelectorAll('td.xs-sel').forEach(x => x.classList.remove('xs-sel')); const bx = box(); if (bx && (bx.r1 !== bx.r2 || bx.c1 !== bx.c2)) cellsIn(bx).forEach(x => x.classList.add('xs-sel')); };
    wrap.addEventListener('focusin', e => { const td = e.target.closest?.('td[data-r]'); if (!td || e.target !== td || e.relatedTarget?.classList?.contains('xs-clip')) return; if (sel.ext) sel.ext = false; else sel.a = at(td); sel.b = at(td); paintSel(); });
    wrap.onmousedown = e => { const td = e.target.closest('td[data-r]'); if (!td || e.button || td.querySelector('input')) return; if (e.shiftKey && sel.a) { e.preventDefault(); sel.ext = true; td.focus(); return; } sel.drag = true; };
    wrap.onmouseover = e => { if (!sel.drag || !(e.buttons & 1)) return; const td = e.target.closest('td[data-r]'); if (!td || !sel.a) return; sel.b = at(td); paintSel(); };
    if (!wire.mu) { wire.mu = 1; addEventListener('mouseup', () => document.querySelectorAll('.xs-wrap').forEach(w => { if (w._sel) w._sel.drag = false; }), true); }
    const selText = () => { const bx = box(); return g.v.slice(bx.r1, bx.r2 + 1).map(row => row.slice(bx.c1, bx.c2 + 1).map(v => String(v ?? '')).join('\t')).join('\n'); };
    wrap.onkeydown = e => {
      const td = e.target.closest?.('td[data-r]'); if (!td || e.target.tagName === 'INPUT') return;
      if (clipKey(e, selText, t => { if (!ed) return toast('보기 전용이라 붙여넣을 수 없어요');
        const bx = box() || { r1: +td.dataset.r, c1: +td.dataset.c, r2: +td.dataset.r, c2: +td.dataset.c }; let n = 0;
        const put = (x, v) => { const r = +x.dataset.r, c = +x.dataset.c; if (x.classList.contains('xs-e') && v !== String(g.v[r][c] ?? '').trim()) { n++; save(kind, x, g, v, true); } };
        if (t == null) cellsIn(bx).forEach(x => put(x, '')); // 잘라내기 = 고른 칸 비우기
        else { const rows = tsv(t); if (rows.length === 1 && rows[0].length === 1) cellsIn(bx).forEach(x => put(x, rows[0][0])); // 한 칸 값 → 고른 칸 모두
          else rows.forEach((row, i) => row.forEach((v, j) => { const x = wrap.querySelector(`td[data-r="${bx.r1 + i}"][data-c="${bx.c1 + j}"]`); if (x) put(x, v); })); }
        if (n) toast(`${n}칸 ${t == null ? '비우는' : '붙여넣는'} 중…`); })) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); sel.a = { r: 0, c: 0, r2: 0, c2: 0 }; sel.b = { r: g.rows - 1, c: g.cols - 1, r2: g.rows - 1, c2: g.cols - 1 }; paintSel(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && ['d', 'r'].includes(e.key.toLowerCase())) { e.preventDefault(); if (!ed) return toast('보기 전용이라 채울 수 없어요'); // Ctrl+D 아래로 · Ctrl+R 오른쪽으로 채우기
        const bx = box(), dn = e.key.toLowerCase() === 'd'; if (!bx || (dn ? bx.r2 === bx.r1 : bx.c2 === bx.c1)) return toast(dn ? '채울 칸을 위에서 아래로 두 줄 이상 골라 주세요' : '채울 칸을 왼쪽에서 오른쪽으로 두 칸 이상 골라 주세요');
        return rangeOp(kind, bx, { op: 'filldown', dir: dn ? 'down' : 'right' }); }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key, mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Enter: e.shiftKey ? [-1, 0] : [1, 0], Tab: e.shiftKey ? [0, -1] : [0, 1] }[k];
      if (mv && e.shiftKey && k.startsWith('Arrow')) { e.preventDefault(); const b = wrap.querySelector(`td[data-r="${sel.b.r}"][data-c="${sel.b.c}"]`) || td; sel.ext = true; move(b, mv); if (sel.ext) sel.ext = false; return; }
      if (mv) { e.preventDefault(); move(td, mv); return; }
      if (ed && (k === 'Delete' || k === 'Backspace') && box() && cellsIn(box()).length > 1) { e.preventDefault(); let n = 0; cellsIn(box()).forEach(x => { if (x.classList.contains('xs-e') && String(g.v[x.dataset.r][x.dataset.c] ?? '').trim()) { n++; save(kind, x, g, '', true); } }); if (n) toast(`${n}칸 비우는 중…`); return; }
      if (!ed || !td.classList.contains('xs-e')) return;
      if (k === 'F2') { e.preventDefault(); edit(kind, td, g, null); }
      else if (k === 'Delete') { e.preventDefault(); if (String(g.v[+td.dataset.r][+td.dataset.c]).trim()) save(kind, td, g, ''); }
      else if (k === 'Backspace') { e.preventDefault(); edit(kind, td, g, ''); }
      else if (k.length === 1) { e.preventDefault(); edit(kind, td, g, k); }
      else if (k === 'Process' || e.keyCode === 229) edit(kind, td, g, ''); // 한글: 입력칸으로 포커스만 옮기면 조합이 이어짐
    };
    if (!ed) return;
    host.querySelectorAll('[data-merge]').forEach(bt => bt.onclick = () => { const bx = box(); if (!bx || (bt.dataset.merge === '1' && bx.r1 === bx.r2 && bx.c1 === bx.c2)) return toast(bt.dataset.merge === '1' ? '합칠 칸을 두 칸 이상 골라 주세요' : '풀 칸을 먼저 골라 주세요'); rangeOp(kind, bx, { op: 'merge', on: bt.dataset.merge === '1' }); });
    host.querySelectorAll('[data-fill]').forEach(bt => bt.onclick = () => { const bx = box(); if (!bx) return toast('칠할 칸을 먼저 골라 주세요');
      const cells = cellsIn(bx).map(x => [+x.dataset.r, +x.dataset.c]); fill(kind, g, cells, bt.dataset.fill, cellLabel(g, cells[0][0], cells[0][1])); });
    // 칸 너비: 머리글 오른쪽 끝을 끌어서(엑셀처럼). 놓으면 원본 시트에도 저장 → 엑셀 내려받기에도 같은 너비
    wrap.onpointerdown = e => { const h = e.target.closest('.xs-rsz'); if (!h) return; e.preventDefault(); const c = +h.parentElement.dataset.col, col = wrap.querySelectorAll('col')[c + 1], x0 = e.clientX, w0 = col.getBoundingClientRect().width || parseFloat(col.style.width);
      h.setPointerCapture(e.pointerId); const tb = wrap.querySelector('table'), t0 = tb.getBoundingClientRect().width; h.onpointermove = ev => { const w = Math.max(18, Math.round(w0 + ev.clientX - x0)); col.style.width = w + 'px'; tb.style.width = (t0 + w - w0) + 'px'; };
      h.onpointerup = async () => { h.onpointermove = h.onpointerup = null; const w = parseFloat(col.style.width); if (Math.abs(w - w0) < 2) return; g.w[c] = Math.round(w / 0.9);
        try { await call({ kind, op: 'width', tab: s.tab, c: c + 1, w: g.w[c] }); toast(`${colName(c)}열 너비 저장했어요`); } catch (er) { toast(er.message); } }; };
    // 휴대폰은 눌러서 바로 입력, PC는 엑셀처럼 칸 고르고 타자/F2 · 더블클릭(오른쪽 클릭) = 메모
    wrap.onclick = e => { const td = e.target.closest('td.xs-e'); if ((touch || (kind === 'overtime' && !e.shiftKey && otWhere(g, +td?.dataset.r, +td?.dataset.c))) && td && !td.querySelector('input')) edit(kind, td, g, null); };
    if (kind === 'overtime') wrap.ondblclick = e => { const td = e.target.closest('td.xs-e'); if (!td || !otWhere(g, +td.dataset.r, +td.dataset.c)) return; e.preventDefault(); td._cancel?.(); arriveEdit(kind, td, g); };
    wrap[kind === 'overtime' ? 'oncontextmenu' : 'ondblclick'] = wrap.oncontextmenu = e => { const td = e.target.closest('td[data-r]'); if (!td || td.querySelector('input')) return; e.preventDefault(); noteEdit(kind, td, g); };
  }
  // 엑셀처럼 옆 칸으로: 합친 칸은 건너뛰고, 표 밖이면 그대로
  function move(td, [dr, dc]) {
    const wrap = td.closest('.xs-wrap'); let r = +td.dataset.r + (dr > 0 ? td.rowSpan - 1 : 0), c = +td.dataset.c + (dc > 0 ? td.colSpan - 1 : 0);
    for (let i = 0; i < 400; i++) { r += dr; c += dc; if (r < 0 || c < 0) return; const t = wrap.querySelector(`td[data-r="${r}"][data-c="${c}"]`); if (t) { t.focus(); return; } if (!wrap.querySelector(`td[data-r="${r}"]`)) return; }
  }
  // 저장 뒤 서버가 돌려준 값만 바꾼다(색·합친 칸·너비는 그대로). 예전 서버(grid 전체)도 받는다
  function applySaved(s, tab, j) { const g = s.grid[tab]; if (j.grid) { s.grid[tab] = j.grid; return; } if (!g || !j.v) return; g.v = j.v; g.rows = Math.max(g.rows, j.v.length); delete g._b; delete g._l; delete g._dm; delete g._lm; for (const k in s.pend || {}) { const [r, c] = k.split(','); if (g.v[r]) g.v[r][c] = s.pend[k]; } }
  const patchV = (g, r, c, val) => { const v = g.v.map(x => x.slice()); if (v[r]) v[r][c] = val; return v; };
  // 칸 색 채우기(초록·빨강·지우기): 원본 시트에 저장하고 화면 색은 바로 바꿈
  const FILL = { g: ['#c6efce', '#006100'], r: ['#ffc7ce', '#9c0006'], y: ['#ffe598', ''], '': ['', ''] }; // 노랑 = 원본 시트 줄 강조 색
  // 백그라운드 저장: 화면은 바로 바뀌고, 서버 저장은 순서대로 뒤에서. 머리줄에 「저장 중 n」 표시
  function later(kind, job) {
    const s = S[kind]; s.qn = (s.qn || 0) + 1; sv(kind);
    s.q = (s.q || Promise.resolve()).then(job).catch(er => (window.toast.err || toast)(er.message)).finally(() => { s.qn--; sv(kind); if (!s.qn && s.logOpen) { s.log = null; call({ kind, op: 'log' }).then(j => { s.log = j.log; paint(kind); }).catch(() => {}); } });
    return s.q;
  }
  const sv = kind => { const el = document.getElementById(KINDS[kind].host)?.querySelector('.xs-sv'); if (el) el.textContent = S[kind].qn ? `저장 중 ${S[kind].qn}` : S[kind].qd ? '저장됨' : ''; if (S[kind].qn) S[kind].qd = 1; };
  // 칸 값 바로 바꾸고 서버 저장은 뒤에서(같은 칸 대기 값은 서버 응답이 덮지 않게 s.pend)
  function putLater(kind, g, r, c, v, label) {
    const s = S[kind], tab = s.tab, k = r + ',' + c, was = g.v[r][c]; s.pend = s.pend || {}; s.pend[k] = v; g.v[r][c] = v; delete g._b; delete g._dm; delete g._lm;
    return later(kind, async () => { try { const j = await call({ kind, op: 'set', tab, r: r + 1, c: c + 1, v, was, label }); if (s.pend[k] === v) delete s.pend[k];
        if (j.conflict) { toast(j.msg); applySaved(s, tab, { v: patchV(s.grid[tab], r, c, j.was) }); paint(kind); } else { applySaved(s, tab, j); if (kind === 'offsheet') window.dispatchEvent(new Event('offchange')); } }
      catch (er) { if (s.pend[k] === v) delete s.pend[k]; g.v[r][c] = was; delete g._b; paint(kind); throw er; } });
  }
  async function fill(kind, g, cells, color, label, quiet) {
    const s = S[kind], tab = s.tab, was = cells.map(([r, c]) => g.s[r + ',' + c]), [bg, fc] = FILL[color];
    const put = st => cells.forEach(([r, c], i) => { const k = r + ',' + c, o = st ? st[i] : g.s[k] || ['', '', 0, ''], n = st ? o : [bg, fc, o[2] || 0, o[3] || '']; if (n && (n[0] || n[1] || n[2] || n[3])) g.s[k] = n; else delete g.s[k]; });
    put(); if (!quiet) paint(kind);
    return later(kind, async () => { try { await call({ kind, op: 'fill', tab, cells: cells.map(([r, c]) => [r + 1, c + 1]), color, label }); } catch (er) { put(was); paint(kind); throw er; } });
  }
  // 칸 범위 작업(Ctrl+D·Ctrl+R·셀 합치기): 서버가 원본 시트에서 하고 표 전체(수식·합친 칸 포함)를 돌려줌
  async function rangeOp(kind, bx, body) {
    const s = S[kind], tab = s.tab, bz = window.toast.busy ? window.toast.busy('바꾸는 중…') : null, req = { kind, tab, r1: bx.r1 + 1, c1: bx.c1 + 1, r2: bx.r2 + 1, c2: bx.c2 + 1, ...body };
    try { let j = await call(req);
      if (j.confirm) { bz?.done(''); if (!(await window.ask(j.msg, { title: '셀을 합칠까요?', ok: '합치기' }))) return; j = await call({ ...req, force: true }); }
      applySaved(s, tab, j); bz ? bz.done(j.what || '바꿨어요') : toast(j.what || '바꿨어요'); if (kind === 'offsheet') window.dispatchEvent(new Event('offchange')); }
    catch (er) { bz ? bz.fail(er.message) : toast(er.message); }
    paint(kind); document.getElementById(KINDS[kind].host)?.querySelector(`.xs-wrap td[data-r="${bx.r1}"][data-c="${bx.c1}"]`)?.focus({ preventScroll: true });
  }
  const cellCss = st => st ? `${st[0] ? `background-color:${st[0]};` : ''}${st[1] ? `color:${st[1]};` : ''}` : '';
  const showV = (td, v) => { if (td.classList.contains('xs-long')) td.innerHTML = `<span>${esc(v)}</span>`; else td.textContent = v; td.classList.toggle('xs-neg', /^-\d/.test(v)); };
  // 복사·붙여넣기(Ctrl/⌘+C·X·V): 숨은 글상자로 브라우저 기본 클립보드를 그대로 씀(권한 창 없음). 엑셀에서 여러 칸 복사한 것도 칸마다 나눠 붙임
  function clipKey(e, text, paste) {
    const k = e.key.toLowerCase(); if (!(e.ctrlKey || e.metaKey) || e.altKey || !['c', 'x', 'v'].includes(k)) return false;
    const back = document.activeElement, ta = document.createElement('textarea'); ta.className = 'xs-clip'; ta.setAttribute('aria-hidden', 'true'); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.append(ta); const done = () => { back?.focus({ preventScroll: true }); ta.remove(); }; // 먼저 돌아가야 focusin 에서 클립보드 상자에서 온 걸 알아봄(고른 칸 유지)
    if (k === 'v') { let got = false; ta.onpaste = ev => { got = true; ev.preventDefault(); const t = ev.clipboardData.getData('text/plain'); done(); paste(t); }; ta.focus();
      setTimeout(() => { if (got) return; done(); navigator.clipboard?.readText?.().then(paste).catch(() => toast('붙여넣기를 할 수 없어요. 브라우저 클립보드 권한을 확인해 주세요')); }, 300); }
    else { e.preventDefault(); ta.value = text(); ta.focus(); ta.select(); try { document.execCommand('copy'); } catch (er) { navigator.clipboard?.writeText?.(ta.value); } done(); if (k === 'x') paste(null); }
    return true;
  }
  const tsv = t => String(t).replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(l => l.split('\t').map(x => x.trim())).slice(0, 100);
  // 다시 그리지 않고 칸만 바꿔서 빠르게(합계 칸은 서버 값으로)
  async function save(kind, td, g, v, quiet) {
    if (kind === 'overtime' && !quiet && otPlan(g, +td.dataset.r, +td.dataset.c, v, 'leave')) return otCommit(kind, g, +td.dataset.r, +td.dataset.c, v, 'leave');
    const s = S[kind], r = +td.dataset.r, c = +td.dataset.c, was = g.v[r][c], tab = s.tab, k = r + ',' + c, lb = cellLabel(g, r, c) || colName(c) + (r + 1);
    s.pend = s.pend || {}; s.pend[k] = v; g.v[r][c] = v; showV(td, v); td.classList.add('xs-saving');
    try {
      const j = await call({ kind, op: 'set', tab, r: r + 1, c: c + 1, v, was, label: cellLabel(g, r, c) }); delete s.pend[k];
      if (j.conflict) { toast(j.msg); g.v = patchV(g, r, c, j.was); } else { applySaved(s, tab, j); if (j.f && !g.f.includes(k)) { g.f.push(k); td.classList.replace('xs-e', 'xs-f'); } if (j.healed) { s.grid = { [tab]: s.grid[tab] }; load(kind, tab, true); } if (!quiet) toast(`${lb} 저장했어요`); if (kind === 'offsheet') window.dispatchEvent(new Event('offchange')); }
    } catch (er) { delete s.pend[k]; g.v[r][c] = was; toast(er.message); }
    td.classList.remove('xs-saving'); const w = td.closest('.xs-wrap');
    if (w && S[kind].grid[tab] === g) { showV(td, g.v[r][c]); w.querySelectorAll('td.xs-f').forEach(f => { const x = g.v[f.dataset.r]?.[f.dataset.c] ?? ''; if (f.textContent !== x) showV(f, x); }); }
    if (s.logOpen) { s.log = null; call({ kind, op: 'log' }).then(j => { s.log = j.log; paint(kind); }).catch(() => {}); }
  }
  // init: 타자로 시작(그 글자부터, 방향키 = 칸 이동) · null: F2/누르기(원래 값, 좌우 방향키 = 글자 사이)
  function edit(kind, td, g, init) {
    const r = +td.dataset.r, c = +td.dataset.c, was = String(g.v[r][c] ?? '');
    td.classList.add('xs-on'); td.innerHTML = `<input class="xs-in" maxlength="100" autocomplete="off" aria-label="${esc(cellLabel(g, r, c) || colName(c) + (r + 1))}">`;
    const inp = td.querySelector('input'); inp.value = init ?? was; inp.focus(); if (init == null) inp.select(); let done = false;
    td._cancel = () => { done = true; td.classList.remove('xs-on'); showV(td, g.v[r][c]); };
    const finish = (ok, mv) => {
      if (done) return; done = true; const v = inp.value.trim(); td.classList.remove('xs-on'); showV(td, g.v[r][c]);
      if (ok && v !== was.trim()) save(kind, td, g, v);
      if (mv !== undefined) mv ? move(td, mv) : td.focus();
    };
    inp.onkeydown = e => {
      if (e.isComposing) return; const k = e.key, end = inp.selectionStart === inp.value.length && inp.selectionEnd === inp.value.length, start = inp.selectionEnd === 0;
      const mv = k === 'Enter' ? (e.shiftKey ? [-1, 0] : [1, 0]) : k === 'Tab' ? (e.shiftKey ? [0, -1] : [0, 1]) : k === 'ArrowUp' ? [-1, 0] : k === 'ArrowDown' ? [1, 0]
        : k === 'ArrowLeft' && (init != null || start) ? [0, -1] : k === 'ArrowRight' && (init != null || end) ? [0, 1] : null;
      if (mv) { e.preventDefault(); finish(true, mv); } else if (k === 'Escape') { e.preventDefault(); finish(false, 0); }
    };
    inp.onblur = () => finish(true);
  }
  // 칸 메모(엑셀 메모와 같음 · 내려받은 엑셀에도 남음)
  function noteEdit(kind, td, g) {
    document.querySelector('.xs-npop')?.remove(); const s = S[kind], r = +td.dataset.r, c = +td.dataset.c, k = r + ',' + c, was = (g.n || {})[k] || '', tab = s.tab, lb = cellLabel(g, r, c) || colName(c) + (r + 1);
    const pop = document.createElement('form'); pop.className = 'xn-pop xs-npop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', lb + ' 메모');
    pop.innerHTML = `<b>메모 · ${esc(lb)}</b><textarea name="n" rows="4" maxlength="1000" placeholder="이 칸에 남길 메모" aria-label="메모 내용"></textarea><div class="xn-acts">${was ? '<button type="button" data-clear>메모 삭제</button>' : ''}<span></span><button type="button" data-x>취소</button><button class="primary">저장</button></div>`;
    document.body.append(pop); const ta = pop.querySelector('textarea'); ta.value = was;
    const rc = td.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, rc.right + 6)) + 'px'; pop.style.top = Math.max(8, Math.min(innerHeight - ph - 8, rc.top)) + 'px'; ta.focus();
    const close = () => { pop.remove(); document.removeEventListener('mousedown', out, true); td.focus({ preventScroll: true }); }, out = e => { if (!pop.contains(e.target)) close(); };
    setTimeout(() => document.addEventListener('mousedown', out, true));
    const put = async note => { close(); note = note.trim(); if (note === was) return; g.n = g.n || {}; const paintN = n => { if (n) g.n[k] = n; else delete g.n[k]; td.classList.toggle('xs-note', !!n); td.title = n; };
      paintN(note); try { await call({ kind, op: 'note', tab, r: r + 1, c: c + 1, note, label: cellLabel(g, r, c) }); toast(note ? `${lb} 메모 저장했어요` : `${lb} 메모 지웠어요`); } catch (er) { paintN(was); toast(er.message); } };
    pop.onsubmit = e => { e.preventDefault(); put(ta.value); };
    pop.onkeydown = e => { if (e.key === 'Escape') close(); else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); put(ta.value); } };
    pop.querySelector('[data-x]').onclick = close; const cl = pop.querySelector('[data-clear]'); if (cl) cl.onclick = () => put('');
  }
  function wireUpload(kind, host) {
    host.querySelectorAll('input[type=file]').forEach(fi => fi.onchange = async () => {
      const f = fi.files[0]; if (!f) return;
      if (S[kind].d?.ready && !(await window.ask(`지금 화면의 양식이 「${f.name}」 내용으로 바뀌어요. 지금까지 시트는 구글 드라이브에 그대로 남아요.`, { title: '엑셀 양식을 다시 올릴까요?', ok: '올리기' }))) { fi.value = ''; return; }
      const bz = window.toast.busy ? window.toast.busy('엑셀을 올려 구글 시트로 바꾸는 중이에요…') : (toast('올리는 중이에요'), null);
      try { const b64 = await new Promise((ok, no) => { const rd = new FileReader(); rd.onload = () => ok(String(rd.result).split(',')[1]); rd.onerror = no; rd.readAsDataURL(f); });
        const j = await call({ kind, op: 'import', b64 }); const s = S[kind]; s.d = j; s.grid = {}; if (j.grid) { s.grid[j.grid.name] = j.grid; s.tab = j.grid.name; } s.jump = true; bz ? bz.done('양식을 올렸어요') : toast('양식을 올렸어요'); paint(kind); }
      catch (er) { bz ? bz.fail(er.message) : toast(er.message); }
      fi.value = '';
    });
  }

  // ---------- 보기 좋은 화면: 엑셀 블록을 읽어 월별 표·연차 현황으로 (입력은 원래 칸에 그대로) ----------
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const todayK = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  // 공휴일·일요일 칸(진한 음영)과 퇴사자(최근 직원 명단에 없는 이름)
  const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const holOf = (y, m, d) => (window.XsApp?.holidays?.() || {})[ymd(y, m, d)] || null;
  const gone = name => { const X = window.XsApp; return !!X && X.staffN() >= 3 && !X.staff(name); }; // 명단이 비어 있으면 표시 안 함
  function dayMarks(g) {
    if (g._dm) return g._dm; const out = {};
    blocks(g).forEach(b => b.dc.forEach((c, i) => { const wd = new Date(b.y, b.mo - 1, i + 1).getDay(), k = holOf(b.y, b.mo, i + 1) ? 'hol' : wd === 0 ? 'sun' : ''; if (k) [b.r, ...b.people.map(p => p.r)].forEach(r => { out[r + ',' + c] = k; }); }));
    return (g._dm = out);
  }
  function blocks(g) {
    if (g._b) return g._b; const out = [], yTab = +((g.name.match(/20\d\d/) || [])[0] || 0);
    for (let r = 0; r < g.rows; r++) {
      const row = g.v[r], days = {}; let mo = 0, sumC = -1, n = 0;
      row.forEach((v, c) => { v = String(v).trim(); let m; if ((m = v.match(/^(\d{1,2})\/(\d{1,2})$/))) { days[c] = +m[2]; mo = mo || +m[1]; n++; } else if (/^\d{1,2}$/.test(v) && +v >= 1 && +v <= 31) { days[c] = +v; n++; } else if (v === '합계') sumC = c; });
      if (n < 20) continue;
      const cols = Object.keys(days).map(Number).sort((a, b) => a - b); if (days[cols[0]] !== 1) continue;
      const fc = cols[0], label = row.slice(0, fc).map(x => String(x).trim()).find(Boolean) || '', mm = label.match(/(\d{1,2})\s*월/); if (mm) mo = +mm[1]; if (!mo) continue;
      const y = +((label.match(/20\d\d/) || [])[0] || yTab || todayK().slice(0, 4)), dim = new Date(y, mo, 0).getDate();
      const dc = []; cols.forEach(c => { if (days[c] === dc.length + 1 && days[c] <= dim) dc.push(c); });
      const end = Math.max(sumC, dc[dc.length - 1]), b = { r, y, mo, dc, sumC, fc, people: [], notes: [] };
      for (let rr = r + 1; rr < g.rows; rr++) {
        const v = g.v[rr], name = v.slice(0, fc).map(x => String(x).trim()).find(Boolean) || '';
        if (!name) { const t = v.map(x => String(x).trim()).filter(Boolean); if (t.length && rr === r + 1) continue; break; }
        if (/^비고/.test(name)) { const t = v.map(x => String(x).trim()).filter(Boolean).join(' ').replace(/^비고\s*:?\s*/, ''); if (t) b.notes.push(t); continue; }
        b.people.push({ r: rr, name, sum: sumC >= 0 ? String(v[sumC]).trim() : '', memo: v.slice(end + 1).map(x => String(x).trim()).filter(Boolean).join(' ') });
      }
      if (b.people.length) out.push(b);
    }
    return (g._b = out);
  }
  function leaveSecs(g) {
    if (g._l) return g._l; const out = [];
    const hr = g.v.findIndex(row => row.some(v => String(v).trim() === '이름') && row.some(v => /남은/.test(v))); if (hr < 0) return (g._l = out);
    const row = g.v[hr], ncs = row.map((v, c) => String(v).trim() === '이름' ? c : -1).filter(c => c >= 0);
    ncs.forEach((nc, i) => {
      const lim = ncs[i + 1] ?? g.cols, h = {}; for (let c = nc; c < lim; c++) { const t = String(row[c]).trim(); if (t) h[t] = c; }
      const months = []; for (let m = 1; m <= 12; m++) if (h[m + '월'] != null) months.push(h[m + '월']);
      const left = Object.keys(h).find(k => /남은/.test(k)), acc = Object.keys(h).find(k => /누적/.test(k)), hired = Object.keys(h).find(k => /입사/.test(k));
      const title = (g.v[hr - 1] || []).slice(Math.max(0, nc - 2), nc + 3).map(x => String(x).trim()).find(Boolean) || (left || '').replace('남은', '').trim();
      const sec = { title, nc, months, carry: h['이월'], left: h[left], acc: h[acc], hired: h[hired], kind: (left || '').replace('남은', '').trim() || '연차', people: [] };
      const memoTo = (ncs[i + 1] ?? g.cols) - 2;
      for (let r = hr + 1; r < g.rows; r++) { const nm = String(g.v[r][nc] || '').trim(); if (!nm) continue; if (/^[*※]/.test(nm) || /미만|근로/.test(nm)) break; sec.people.push({ r, name: nm, memo: g.v[r].slice((sec.acc ?? nc) + 1, Math.max((sec.acc ?? nc) + 1, memoTo + 1)).map(x => String(x).trim()).filter(Boolean).join(' ') }); }
      if (sec.people.length && months.length) out.push(sec);
    });
    return (g._l = out);
  }
  const chipCls = v => /^off$/i.test(v) ? 'off' : /대휴/.test(v) ? 'sub' : /half|반차/i.test(v) ? 'half' : /연차|월차/.test(v) ? 'leave' : /출근|입사/.test(v) ? 'in' : /퇴사/.test(v) ? 'out' : 'etc';
  const mins = v => { const n = +String(v).replace(/,/g, ''); if (!v || !isFinite(n)) return ''; const a = Math.abs(n), h = Math.floor(a / 60), m = a % 60; return (n < 0 ? '−' : '') + (h ? `${h}시간${m ? ' ' + m + '분' : ''}` : `${m}분`); };
  function pickBlock(s, bs) { const key = s.tab + '|' + s.mo; let b = bs.find(x => x.r === s.blk && s.blkTab === s.tab); if (!b) { const t = todayK(), cur = bs.find(x => x.y === +t.slice(0, 4) && x.mo === +t.slice(5, 7)); b = cur || bs[bs.length - 1]; s.blk = b.r; s.blkTab = s.tab; } return b; }
  // ---------- 오버타임 시각 입력: 2130 → 21:30 퇴근 → 기준 퇴근보다 늦은 분. 더블클릭 = 출근 시각(지각 빨강·일찍 초록, 비고 칸에 자동 기록) ----------
  // 기준: 마케팅팀 09:00~19:00(토요일 안 나옴), 그 외 10:15~20:30, 토요일 16:30 퇴근
  const hhmm = n => `${String(Math.floor(n / 60) % 24).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const parseT = (v, loose) => { const m = String(v).trim().match(loose ? /^(\d{1,2}):?(\d{2})$/ : /^(\d{1,2}):(\d{2})$|^(\d{2})(\d{2})$/); if (!m) return null; const h = +(m[1] ?? m[3]), mi = +(m[2] ?? m[4]); return h < 30 && mi < 60 ? h * 60 + mi : null; };
  function otWhere(g, r, c) { const b = blocks(g).find(x => x.people.some(p => p.r === r) && x.dc.includes(c)); if (!b) return null; const p = b.people.find(x => x.r === r), day = b.dc.indexOf(c) + 1, wd = new Date(b.y, b.mo - 1, day).getDay(); return { b, p, day, wd }; }
  function otStd(name, wd) { const mk = /마케팅/.test(window.XsApp?.staff?.(name)?.team || ''); if (wd === 6) return mk ? null : { mk, s: 615, e: 990 }; return mk ? { mk, s: 540, e: 1140 } : { mk, s: 615, e: 1230 }; }
  const noteT = (n, k) => { const m = String(n || '').match(new RegExp(k + '\\s*(\\d{1,2}):(\\d{2})')); return m ? +m[1] * 60 + +m[2] : null; };
  // mode 'leave'(칸 입력) · 'arrive'(더블클릭). 시각이 아니면 null → 숫자(분) 그대로 저장
  function otPlan(g, r, c, raw, mode) {
    const w = otWhere(g, r, c); if (!w) return null; const t = parseT(raw, mode === 'arrive'); if (t == null) return mode === 'arrive' ? { err: '출근 시각을 1030 이나 10:30 처럼 넣어 주세요' } : null;
    const st = otStd(w.p.name, w.wd); if (!st) return { err: '토요일은 마케팅팀 기준 시간이 없어요. 분으로 직접 넣어 주세요' };
    const k = r + ',' + c, note = (g.n || {})[k] || '', cur = +String(g.v[r][c] ?? '').replace(/,/g, '') || 0;
    const a0 = noteT(note, '출근'), l0 = noteT(note, '퇴근'), aDiff = a => a == null ? 0 : st.s - a, why0 = (String(note).match(/사유\s+(.+)$/) || [])[1] || '';
    let a = a0, l = l0; if (mode === 'arrive') a = t; else l = t < st.s ? t + 1440 : t;
    return otPlanV({ w, st, a, l, why: mode === 'arrive' ? why0 : '', cur, a0, mode });
  }
  // 일찍 퇴근 사유: 병가 = 차감 없음, OT소진·기타 = 일찍 간 분만큼 빼기
  function otPlanV(x) {
    const { st, a, l, why } = x, aDiff = q => q == null ? 0 : st.s - q, base = l != null ? (l < st.e && why === '병가' ? 0 : l - st.e) : x.cur - aDiff(x.a0), late = a != null ? a - st.s : 0;
    const rem = [a != null && late ? `${hhmm(a)} 출근 (${late > 0 ? '지각 ' + late + '분' : -late + '분 일찍'})` : '', l != null && l < st.e && why ? `${hhmm(l)} 퇴근 (${why})` : ''].filter(Boolean).join(', ');
    return { ...x, v: String(base + aDiff(a)), early: l != null && l < st.e, late, rem, note: [a != null ? '출근 ' + hhmm(a) : '', l != null ? '퇴근 ' + hhmm(l) : '', l != null && l < st.e && why ? '사유 ' + why : ''].filter(Boolean).join(' · ') };
  }
  // 일찍 퇴근 팝업: OT소진 / 병가 / 기타(직접 입력) → 고른 값(취소면 null)
  function whyPop(anchor, pl) {
    return new Promise(done => {
      document.querySelector('.xn-pop')?.remove(); const pop = document.createElement('form'); pop.className = 'xn-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '일찍 퇴근 사유');
      pop.innerHTML = `<b>${pl.w.b.mo}/${pl.w.day} ${esc(pl.w.p.name)} · ${hhmm(pl.l)} 퇴근 (기준 ${hhmm(pl.st.e)}보다 ${pl.st.e - pl.l}분 일찍)</b><div class="xn-opts"><button type="button" class="xs-fill" data-w="OT소진">OT소진</button><button type="button" class="xs-fill" data-w="병가">병가</button></div><label><input name="t" maxlength="30" placeholder="기타: 직접 입력" aria-label="기타 사유"></label><small class="muted">OT소진·기타 = ${pl.st.e - pl.l}분 차감 · 병가 = 차감 없음. 비고 칸에 적어요</small><div class="xn-acts"><span></span><button type="button" data-x>취소</button><button class="primary">기타로 저장</button></div>`;
      document.body.append(pop); const rc = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
      pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, rc.left + rc.width / 2 - pw / 2)) + 'px'; pop.style.top = (rc.bottom + ph + 8 > innerHeight ? Math.max(8, rc.top - ph - 6) : rc.bottom + 6) + 'px';
      const end = v => { pop.remove(); document.removeEventListener('mousedown', out, true); done(v); }, out = e => { if (!pop.contains(e.target)) end(null); }; setTimeout(() => document.addEventListener('mousedown', out, true));
      pop.querySelector('[data-w]').focus(); pop.querySelectorAll('[data-w]').forEach(b => b.onclick = () => end(b.dataset.w));
      pop.onsubmit = e => { e.preventDefault(); const t = pop.querySelector('input').value.trim(); if (!t) return pop.querySelector('input').focus(); end(t); };
      pop.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); end(null); } }; pop.querySelector('[data-x]').onclick = () => end(null);
    });
  }
  // 비고(합계 오른쪽 칸): 기존 양식 「*혜린 8/17 …」. 같은 날 줄이 있으면 바꿈
  function otRemark(g, w, text) {
    const col = (w.b.sumC >= 0 ? w.b.sumC : w.b.dc[w.b.dc.length - 1]) + 1, given = w.p.name.replace(/\(.*?\)/g, '').trim(), nm = /^[가-힣]{3}$/.test(given) ? given.slice(1) : given, tag = `*${nm} ${w.b.mo}/${w.day} `;
    const was = String(g.v[w.p.r][col] ?? '').trim(), parts = was ? was.split(/\s*\/\s*(?=\*)/).filter(x => !x.startsWith(tag)) : [];
    return { r: w.p.r, c: col, v: [...parts, text ? tag + text : ''].filter(Boolean).join(' / '), was };
  }
  // 화면은 바로 바꾸고(합계·색·비고 포함) 서버 저장은 백그라운드. 일찍 퇴근이면 사유를 먼저 물음
  async function otCommit(kind, g, r, c, raw, mode, anchor) {
    const s = S[kind], tab = s.tab; let pl = otPlan(g, r, c, raw, mode);
    if (pl?.err) { toast(pl.err); return false; }
    if (pl && mode === 'leave' && pl.early) { const why = await whyPop(anchor || document.getElementById(KINDS[kind].host)?.querySelector(`td[data-r="${r}"][data-c="${c}"]`) || document.body, pl); if (why == null) { paint(kind); return false; } pl = otPlanV({ ...pl, why }); }
    const v = pl ? pl.v : raw; if (!pl && v && !isFinite(+v)) { toast('오버타임은 숫자(분)나 퇴근 시각(2130)으로 넣어 주세요'); return false; }
    const w = pl?.w || otWhere(g, r, c), lb = w ? `${w.b.mo}/${w.day} ${w.p.name}` : cellLabel(g, r, c), k = r + ',' + c;
    if (v !== String(g.v[r][c] ?? '').trim()) { putLater(kind, g, r, c, v, lb); const b = w?.b, p = w?.p; if (b && b.sumC >= 0 && g.f.includes(r + ',' + b.sumC)) g.v[r][b.sumC] = String(b.dc.reduce((a, x) => a + (+String(g.v[r][x] ?? '').replace(/,/g, '') || 0), 0)); } // 합계도 바로(서버 값이 오면 그걸로)
    if (pl) { g.n = g.n || {}; g.n[k] = pl.note; later(kind, () => call({ kind, op: 'note', tab, r: r + 1, c: c + 1, note: pl.note, label: lb }));
      const rm = otRemark(g, pl.w, pl.rem); if (rm.v !== rm.was) putLater(kind, g, rm.r, rm.c, rm.v, '비고 ' + lb);
      if (mode === 'arrive') fill(kind, g, [[r, c]], pl.late > 0 ? 'r' : pl.late < 0 ? 'g' : '', lb, true); }
    paint(kind); return true;
  }
  function arriveEdit(kind, td, g) {
    document.querySelector('.xn-pop')?.remove(); const r = +(td.dataset.r), c = +td.dataset.c, w = otWhere(g, r, c); if (!w) return; const st = otStd(w.p.name, w.wd), a0 = noteT((g.n || {})[r + ',' + c], '출근');
    const pop = document.createElement('form'); pop.className = 'xn-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', '출근 시각');
    pop.innerHTML = `<b>${w.b.mo}/${w.day} ${esc(w.p.name)} 출근 시각</b><label><input name="t" inputmode="numeric" maxlength="5" placeholder="${st ? hhmm(st.s).replace(':', '') : '1015'}" value="${a0 != null ? hhmm(a0).replace(':', '') : ''}" aria-label="출근 시각(예: 1030)"></label><small class="muted">기준 ${st ? hhmm(st.s) : '없음(토요일 마케팅)'} · 늦으면 지각(빨강), 일찍이면 초록. 비고 칸에 자동으로 적어요</small><div class="xn-acts"><span></span><button type="button" data-x>취소</button><button class="primary">저장</button></div>`;
    document.body.append(pop); const rc = td.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, rc.left + rc.width / 2 - pw / 2)) + 'px'; pop.style.top = (rc.bottom + ph + 8 > innerHeight ? Math.max(8, rc.top - ph - 6) : rc.bottom + 6) + 'px';
    const inp = pop.querySelector('input'); inp.focus(); inp.select();
    const close = () => { pop.remove(); document.removeEventListener('mousedown', out, true); }, out = e => { if (!pop.contains(e.target)) close(); }; setTimeout(() => document.addEventListener('mousedown', out, true));
    pop.onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); close(); if (v) otCommit(kind, g, r, c, v, 'arrive', td).then(() => document.getElementById(KINDS[kind].host)?.querySelector(`td[data-r="${r}"][data-c="${c}"] button, td[data-r="${r}"][data-c="${c}"]`)?.focus({ preventScroll: true })); };
    pop.onkeydown = e => { if (e.key === 'Escape') close(); }; pop.querySelector('[data-x]').onclick = close;
  }
  // 간단히 보기 오버타임: 누르면 칸 안에 바로 입력 커서(엑셀처럼)
  function inlineEdit(kind, td, g, init) {
    if (td.querySelector('.xn-in')) return; const r = +td.dataset.r, c = +td.dataset.c, was = String(g.v[r][c] ?? '').trim();
    td.classList.add('xn-on'); td.innerHTML = `<input class="xn-in" inputmode="numeric" maxlength="8" autocomplete="off" aria-label="${esc(cellLabel(g, r, c))} 오버타임(분) 또는 퇴근 시각">`; const inp = td.querySelector('input'); inp.value = init ?? was; inp.focus(); if (init == null) inp.select();
    let done = false; const finish = async (ok, mv) => { if (done) return; done = true; const v = inp.value.trim(), next = mv && niceNext(td, mv), nr = next?.dataset.r, nc = next?.dataset.c;
      if (ok && v !== was) await otCommit(kind, g, r, c, v, 'leave', td); else paint(kind);
      const host = document.getElementById(KINDS[kind].host), t = host?.querySelector(nr != null ? `td[data-r="${nr}"][data-c="${nc}"]` : `td[data-r="${r}"][data-c="${c}"]`); t?.querySelector('button')?.focus({ preventScroll: true }); };
    td._cancel = () => { done = true; };
    inp.onkeydown = e => { if (e.isComposing) return; const k = e.key, at0 = inp.selectionEnd === 0, atE = inp.selectionStart === inp.value.length && inp.selectionEnd === inp.value.length;
      const mv = k === 'Enter' ? [e.shiftKey ? -1 : 1, 0] : k === 'Tab' ? [0, e.shiftKey ? -1 : 1] : k === 'ArrowUp' ? [-1, 0] : k === 'ArrowDown' ? [1, 0] : k === 'ArrowLeft' && (init != null || at0) ? [0, -1] : k === 'ArrowRight' && (init != null || atE) ? [0, 1] : null;
      if (mv) { e.preventDefault(); finish(true, mv); } else if (k === 'Escape') { e.preventDefault(); finish(false); } };
    inp.onblur = () => setTimeout(() => finish(true), 0);
  }
  // 공휴일 근무: 오프표 칸이 비었거나 근무 표시면 출근으로 봄(일요일 공휴일 제외). 출근·입사 전, 퇴사 뒤 날은 뺌. Half = 0.5
  const OFFK = /off|대휴|연차|월차|휴가|경조사|병가|퇴사|휴무/i, sameName = (a, b) => { a = String(a).replace(/\s|\(.*?\)/g, ''); b = String(b).replace(/\s|\(.*?\)/g, ''); return a === b || (a.length >= 2 && b.length >= 2 && (a.endsWith(b) || b.endsWith(a))); };
  function holWork(g, b, p, days) {
    const vals = days.map(d => String(g.v[p.r][d.c] ?? '').trim()), st = vals.findIndex(v => /출근|입사/.test(v)), en = vals.findIndex(v => /퇴사/.test(v));
    return days.filter((d, i) => d.h && d.wd !== 0 && (st < 0 || i >= st) && (en < 0 || i < en) && !OFFK.test(vals[i])).map(d => ({ d, n: /half|반차/i.test(String(g.v[p.r][d.c])) ? 0.5 : 1 }));
  }
  // 연차를 몇 월분으로 썼는지: 연차 탭(YYYY연차)의 이월·월별 발생을 앞 달부터 차례로, 오프표의 연차·Half 칸에 날짜 순으로 매김
  function auxLoad(kind, tab) {
    const s = S[kind];
    const fresh = () => s.grid[tab] && Date.now() - (s.updated.get(tab) || 0) <= TTL;
    if (s.auxTimer || s.auxPending || fresh() || !(s.d.tabs || []).includes(tab)) return;
    s.auxTimer = setTimeout(async () => {
      s.auxTimer = null;
      if (S[kind] !== s || !visible(kind) || fresh() || s.tab !== tab.replace(/연차$/, '') || s.writing || s.qn) return;
      s.auxPending = true;
      try { const j = await read(kind, tab); if (j && accept(kind, j)) paint(kind); }
      catch {} finally { s.auxPending = false; }
    }, 0);
  }
  function leaveMemo(kind, g) {
    const s = S[kind], lt = s.grid[(g.name.match(/20\d\d/) || [''])[0] + '연차'];
    auxLoad(kind, (g.name.match(/20\d\d/) || [''])[0] + '연차');
    if (!lt) return {};
    if (g._lm) return g._lm;
    const out = {}, sec = leaveSecs(lt).find(x => /연차/.test(x.kind) || /연차/.test(x.title)); if (!sec) return (g._lm = out);
    const num = (r, c) => c == null ? 0 : +String((lt.v[r] || [])[c] ?? '').replace(/,/g, '') || 0, bs = blocks(g).slice().sort((a, b) => a.mo - b.mo);
    sec.people.forEach(p => {
      const bk = [{ m: 0, n: num(p.r, sec.carry) }, ...sec.months.map((c, i) => ({ m: i + 1, n: num(p.r, c) }))];
      bs.forEach(b => { const pr = b.people.find(x => sameName(x.name, p.name)); if (!pr) return;
        b.dc.forEach((c, i) => { const v = String(g.v[pr.r][c] ?? '').trim(); let amt = /연차|월차/.test(v) ? 1 : /half|반차/i.test(v) ? 0.5 : 0; if (!amt) return; const lab = [];
          while (amt > 0) { const x = bk.find(y => y.n > 0 && y.m <= b.mo); if (!x) { lab.push('미리 씀'); break; } const t = Math.min(x.n, amt); x.n -= t; amt -= t; const l = x.m ? x.m + '월' : '이월'; if (!lab.includes(l)) lab.push(l); }
          out[pr.r + ',' + c] = lab.join('·') + (lab[0] === '미리 씀' ? '' : '분'); }); }); });
    return (g._lm = out);
  }
  function niceHtml(kind, s, g, canEdit) {
    if (/연차|대휴/.test(g.name) || (!blocks(g).length && leaveSecs(g).length)) { const ls = leaveSecs(g); if (ls.length) return leaveHtml(g, ls, canEdit); }
    const bs = blocks(g); if (!bs.length) return '';
    const b = pickBlock(s, bs), t = todayK(), ot = kind === 'overtime';
    const days = b.dc.map((c, i) => { const d = `${b.y}-${String(b.mo).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, wd = new Date(b.y, b.mo - 1, i + 1).getDay(), h = holOf(b.y, b.mo, i + 1); return { c, i: i + 1, wd, today: d === t, h, cls: h ? 'hol' : wd === 0 ? 'sun' : wd === 6 ? 'sat' : '' }; });
    const head = `<div class="xn-months" role="tablist" aria-label="월">${bs.map(x => `<button type="button" role="tab" data-blk="${x.r}" aria-selected="${x.r === b.r}">${x.mo}월</button>`).join('')}${g.part ? '<span class="muted xn-more">다른 달 불러오는 중…</span>' : ''}</div>`;
    let summary = '';
    if (ot) { const tot = b.people.reduce((a, p) => a + (+p.sum || 0), 0); summary = `<div class="xn-cards">${b.people.filter(p => +p.sum).sort((a, c) => (+c.sum) - (+a.sum)).map(p => `<div class="xn-card"><span>${esc(p.name)}${gone(p.name) ? '<em class="xn-out">(퇴)</em>' : ''}</span><b class="${+p.sum < 0 ? 'neg' : ''}">${mins(p.sum)}</b>${Math.abs(+p.sum) >= 60 ? `<small>${esc(p.sum)}분</small>` : ''}</div>`).join('') || '<p class="muted">이번 달 기록이 아직 없어요</p>'}</div><p class="xn-total muted">${b.mo}월 합계 <b>${mins(tot) || '0분'}</b> · 숫자는 분 단위예요</p>`; }
    const kinds = ['off', 'sub', 'half', 'leave'], KL = { off: 'OFF', sub: '대휴', half: 'Half', leave: '연차' };
    // 정렬(머리줄 버튼): 이름·날짜·합계. 기본 = 시트 순서
    const so = s.sort || {}, val = (p, k) => k === 'name' ? p.name : k === 'sum' ? (ot ? +p.sum || 0 : days.filter(d => String(g.v[p.r][d.c] ?? '').trim()).length) : (v => ot ? (v === '' || !isFinite(+v) ? -Infinity : +v) : v)(String(g.v[p.r][k] ?? '').trim());
    const ppl = so.k == null ? b.people : [...b.people].sort((a, c) => { const x = val(a, so.k), y = val(c, so.k), r = typeof x === 'string' ? (x === y ? 0 : !x ? 1 : !y ? -1 : (so.asc ? 1 : -1) * x.localeCompare(y, 'ko')) : (so.asc ? x - y : y - x); return r; });
    const sb = (k, inner, lab) => `<button type="button" class="xn-sort" data-sort="${k}" aria-label="${esc(lab)} 기준 정렬${so.k === String(k) ? (so.asc ? ' (오름차순)' : ' (내림차순)') : ''}">${inner}${so.k === String(k) ? `<i aria-hidden="true">${so.asc ? '▲' : '▼'}</i>` : ''}</button>`;
    const ariaS = k => so.k === String(k) ? ` aria-sort="${so.asc ? 'ascending' : 'descending'}"` : '';
    const lm = ot ? {} : leaveMemo(kind, g), p15 = new Set(s.d.pay15 || []), hw = {}, holNote = [];
    if (!ot) b.people.forEach(p => { const w = holWork(g, b, p, days); if (w.length) hw[p.r] = w; });
    days.filter(d => d.h && d.wd !== 0).forEach(d => { const who = b.people.filter(p => (hw[p.r] || []).some(x => x.d === d)); if (!ot) holNote.push(`${b.mo}/${d.i} ${d.h.name} 근무 → ${who.length ? who.map(p => p.name + ([...p15].some(n => sameName(n, p.name)) ? '(1.5배)' : '')).join(', ') : '없음'}`); });
    const formulas = new Set(g.f);
    const rows = ppl.map(p => {
      const cnt = {}; let cells = '';
      days.forEach(d => { const v = String(g.v[p.r][d.c] ?? '').trim(), k = v ? chipCls(v) : ''; if (k) cnt[k] = (cnt[k] || 0) + 1; const f = formulas.has(p.r + ',' + d.c);
        const css = cellCss(g.s[p.r + ',' + d.c]);
        cells += `<td class="${d.cls}${d.today ? ' tdy' : ''}${canEdit && !f ? ' xn-e' : ''}${css ? ' xn-col' : ''}${s.cur && s.cur[0] === p.r && s.cur[1] === d.c ? ' xn-cur' : ''}" data-r="${p.r}" data-c="${d.c}"${css ? ` style="${css}"` : ''}>${v ? ot ? `<span class="xn-n${/^-/.test(v) ? ' neg' : ''}">${esc(v)}</span>` : `<span class="xn-chip ${k}" title="${esc(v + (lm[p.r + ',' + d.c] ? ' · ' + lm[p.r + ',' + d.c] : ''))}">${esc(v.length > 4 ? v.slice(0, 3) + '…' : v)}</span>${lm[p.r + ',' + d.c] ? `<small class="xn-from">${esc(lm[p.r + ',' + d.c].replace(/분$/, ''))}</small>` : ''}` : ''}</td>`; });
      const hn = (hw[p.r] || []).reduce((a, x) => a + x.n, 0), is15 = [...p15].some(n => sameName(n, p.name));
      const side = ot ? `<td class="xn-sum${+p.sum < 0 ? ' neg' : ''}">${p.sum && p.sum !== '0' ? esc(p.sum) : '<span class="muted">-</span>'}</td>` : `<td class="xn-cnt">${kinds.filter(k => cnt[k]).map(k => `<i class="${k}">${KL[k]} ${cnt[k]}</i>`).join('')}${hn ? `<i class="earn" title="공휴일 근무 ${hn}일 · ${is15 ? '대휴 대신 시급 1.5배' : '대휴 발생'}">${is15 ? '1.5배 ' + hn + '일' : '대휴 +' + hn}</i>` : ''}${!hn && !kinds.some(k => cnt[k]) ? '<span class="muted">-</span>' : ''}</td>`;
      return `<tr><th scope="row"><span>${esc(p.name)}${ot && gone(p.name) ? '<em class="xn-out">(퇴)</em>' : ''}</span>${p.memo ? `<small title="${esc(p.memo)}">${esc(p.memo)}</small>` : ''}</th>${cells}${side}</tr>`; }).join('');
    const legend = ot ? '' : `<div class="xn-legend">${['OFF', '대휴', 'Half', '연차', '출근', '퇴사'].map(v => `<span class="xn-chip ${chipCls(v)}">${v}</span>`).join('')}</div>`;
    return `<div class="xn-bar">${head}${legend}</div>${summary}<div class="xn-wrap"><table class="xn-tbl${ot ? ' ot' : ''}"><thead><tr><th scope="col" class="xn-name"${ariaS('name')}>${sb('name', `${b.y}.${b.mo}월`, '이름')}</th>${days.map(d => `<th scope="col" class="${d.cls}${d.today ? ' tdy' : ''}"${d.h ? ` title="${esc(d.h.name)}"` : ''}${ariaS(d.c)}>${sb(d.c, `<b>${d.i}</b><small>${d.h ? esc(d.h.name.slice(0, 3)) : WD[d.wd]}</small>`, `${b.mo}월 ${d.i}일`)}</th>`).join('')}<th scope="col" class="xn-side"${ariaS('sum')}>${sb('sum', ot ? '합계(분)' : '이번 달', ot ? '합계' : '이번 달 횟수')}</th></tr></thead><tbody>${rows}</tbody></table></div>${b.notes.length || holNote.length ? `<ul class="xn-notes">${b.notes.map(n => `<li>${esc(n)}</li>`).join('')}${holNote.map(n => `<li class="xn-hn">${esc(n)}</li>`).join('')}</ul>` : ''}${ot && days.some(d => d.h) ? '<p class="muted xn-lnote">빨간 날짜 = 공휴일. 공휴일에 일하면 대휴가 생겨요(1.5배 대상자는 대휴 대신 시급 1.5배).</p>' : !ot && holNote.length ? '<p class="muted xn-lnote">공휴일에 칸이 비었거나 근무로 적힌 사람 = 공휴일 근무 → 대휴 +1(1.5배 대상은 대휴 대신 시급 1.5배). OFF·대휴·연차 등 쉰 사람은 대휴 없음. 연차 칸 아래 작은 글씨 = 몇 월분 연차인지(연차 탭의 이월·월별 발생을 앞 달부터 차례로).</p>' : ''}`;
  }
  function leaveHtml(g, secs, canEdit) {
    return secs.map(sec => `<section class="xn-lsec"><h3>${esc(sec.title)}</h3><div class="xn-wrap"><table class="xn-tbl xn-ltbl"><thead><tr><th scope="col" class="xn-name">이름</th>${sec.hired != null ? '<th scope="col">입사</th>' : ''}${sec.carry != null ? '<th scope="col">이월</th>' : ''}${sec.months.map((c, i) => `<th scope="col"><b>${i + 1}월</b></th>`).join('')}<th scope="col" class="xn-side">남은 ${esc(sec.kind)}</th><th scope="col" class="xn-side">누적 사용</th></tr></thead><tbody>
      ${sec.people.map(p => { const v = (r, c) => c == null ? '' : String((g.v[r] || [])[c] ?? '').trim(), ed = c => canEdit && c != null && !g.f.includes(p.r + ',' + c) && !g.f.includes((p.r + 1) + ',' + c);
        return `<tr><th scope="row"><span>${esc(p.name)}</span>${p.memo ? `<small title="${esc(p.memo)}">${esc(p.memo)}</small>` : ''}</th>${sec.hired != null ? `<td class="xn-hire">${esc(v(p.r, sec.hired))}</td>` : ''}${sec.carry != null ? `<td class="${ed(sec.carry) ? 'xn-e2' : ''}" data-lr="${p.r}" data-c="${sec.carry}">${cellL(v(p.r, sec.carry), v(p.r + 1, sec.carry))}</td>` : ''}
          ${sec.months.map((c, i) => `<td class="${ed(c) ? 'xn-e2' : ''}" data-lr="${p.r}" data-c="${c}" data-m="${i + 1}월">${cellL(v(p.r, c), v(p.r + 1, c))}</td>`).join('')}<td class="xn-side xn-left">${esc(v(p.r, sec.left))}</td><td class="xn-side">${esc(v(p.r, sec.acc))}</td></tr>`; }).join('')}</tbody></table></div></section>`).join('') + '<p class="muted xn-lnote">칸 위 작은 회색 숫자 = 발생, 아래 숫자 = 사용. 남은·누적은 자동 계산이에요.</p>';
  }
  const cellL = (gr, us) => gr || us ? `<small class="xn-gr">${gr ? '+' + esc(gr) : ''}</small><b class="xn-us">${esc(us) || ''}</b>` : '';
  // 입력 팝업: 원래 칸(r,c)에 그대로 저장
  function popEdit(kind, anchor, fields, opts) {
    document.querySelector('.xn-pop')?.remove(); const s = S[kind], g = s.grid[s.tab];
    const pop = document.createElement('form'); pop.className = 'xn-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', fields[0].title);
    pop.innerHTML = `<b>${esc(fields[0].title)}</b>${fields.map((f, i) => `<label>${fields.length > 1 ? `<span>${esc(f.label)}</span>` : ''}<input name="f${i}" value="${esc(f.was)}" ${f.num ? 'inputmode="decimal"' : ''} maxlength="40" placeholder="${f.num ? '숫자' : '직접 입력'}" aria-label="${esc(f.label || f.title)}"></label>`).join('')}
      ${fields.length === 1 && anchor.classList.contains('xn-e') ? '<div class="xn-opts xs-fills" role="group" aria-label="칸 색"><button type="button" data-fill="g" class="xs-fill g">초록</button><button type="button" data-fill="y" class="xs-fill y">노랑</button><button type="button" data-fill="r" class="xs-fill r">빨강</button><button type="button" data-fill="" class="xs-fill">색 없음</button></div>' : ''}
      ${opts.length ? `<div class="xn-opts">${opts.map(o => `<button type="button" data-o="${esc(o)}" class="xn-chip ${chipCls(o)}">${esc(o)}</button>`).join('')}</div>` : ''}<div class="xn-acts"><button type="button" data-clear>지우기</button><span></span><button type="button" data-x>취소</button><button class="primary">저장</button></div>`;
    document.body.append(pop); const rc = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - pw - 8, rc.left + rc.width / 2 - pw / 2)) + 'px'; pop.style.top = (rc.bottom + ph + 8 > innerHeight ? Math.max(8, rc.top - ph - 6) : rc.bottom + 6) + 'px';
    const in0 = pop.querySelector('input'); in0.focus(); in0.select();
    const close = () => { pop.remove(); document.removeEventListener('mousedown', out, true); }, out = e => { if (!pop.contains(e.target)) close(); };
    setTimeout(() => document.addEventListener('mousedown', out, true));
    let mv = null; const go = td => { const t = td && mv ? niceNext(td, mv) : td; t?.querySelector('button')?.focus(); };
    const save = async vals => { close(); const ch = fields.filter((f, i) => vals[i].trim() !== String(f.was).trim()); if (!ch.length) return go(anchor);
      if (kind === 'overtime' && fields.length === 1) return otCommit(kind, g, fields[0].r, fields[0].c, vals[0].trim(), 'leave', anchor).then(() => go(document.getElementById(KINDS[kind].host)?.querySelector(`td[data-r="${fields[0].r}"][data-c="${fields[0].c}"]`)));
      const bad = fields.some((f, i) => f.num && vals[i].trim() && !isFinite(+vals[i].trim())); if (bad) { toast('숫자로 넣어 주세요'); return go(anchor); }
      fields.forEach((f, i) => { const v = vals[i].trim(); if (v !== String(f.was).trim()) putLater(kind, g, f.r, f.c, v, f.title + (f.label ? ' ' + f.label : '')); });
      const r0 = anchor.dataset.r ?? anchor.dataset.lr, c0 = anchor.dataset.c; paint(kind);
      const host = document.getElementById(KINDS[kind].host), cell = host?.querySelector(`td[data-c="${c0}"][data-r="${r0}"], td[data-c="${c0}"][data-lr="${r0}"]`);
      go(cell); if (cell) { cell.classList.add('xn-flash'); setTimeout(() => cell.classList.remove('xn-flash'), 1200); } };
    pop.onsubmit = e => { e.preventDefault(); save(fields.map((_, i) => pop.querySelector(`[name=f${i}]`).value)); };
    pop.querySelector('[data-x]').onclick = close;
    pop.onkeydown = e => { if (e.isComposing) return; const t = e.target, inp = t.tagName === 'INPUT', at0 = inp && t.selectionEnd === 0, atE = inp && t.selectionStart === t.value.length && t.selectionEnd === t.value.length;
      if (e.key === 'Escape') { close(); anchor.querySelector('button')?.focus(); }
      else if (inp && (e.key === 'Tab' && !(fields.length > 1 && (t.name === 'f0') !== e.shiftKey) || e.key === 'Enter' || (fields.length === 1 && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) || (e.key === 'ArrowLeft' && at0) || (e.key === 'ArrowRight' && atE))) { // 입력 창 안에서도 Tab·방향키로 옆 칸
        e.preventDefault(); mv = e.key === 'Enter' ? [e.shiftKey ? -1 : 1, 0] : e.key === 'ArrowUp' ? [-1, 0] : e.key === 'ArrowDown' ? [1, 0] : e.key === 'ArrowLeft' ? [0, -1] : e.key === 'ArrowRight' ? [0, 1] : [0, e.shiftKey ? -1 : 1]; pop.requestSubmit(); } };
    pop.querySelector('[data-clear]').onclick = () => save(fields.map(() => ''));
    pop.querySelectorAll('[data-o]').forEach(b => b.onclick = () => save([b.dataset.o]));
    pop.querySelectorAll('[data-fill]').forEach(b => b.onclick = () => { close(); fill(kind, g, [[fields[0].r, fields[0].c]], b.dataset.fill, fields[0].title); });
  }
  // 간단히 보기 표에서 옆 입력 칸(못 고치는 칸은 건너뜀)
  function niceNext(td, [dr, dc]) {
    const tb = td.closest('tbody'); let ri = td.parentElement.sectionRowIndex, ci = td.cellIndex;
    for (let i = 0; i < 200; i++) { ri += dr; ci += dc; const t = tb?.rows[ri]?.cells[ci]; if (!t) return null; if (t.matches('td.xn-e, td.xn-e2') && t.querySelector('button')) return t; }
    return null;
  }
  // 간단히 보기 붙여넣기: 오른쪽·아래 입력 칸으로 나눠 저장하고 한 번만 다시 그림
  async function nicePaste(kind, g, td0, rows) {
    const s = S[kind], tab = s.tab, jobs = []; let rowTd = td0;
    for (const row of rows) { let td = rowTd; for (const v of row) { if (!td) break; const r = +td.dataset.r, c = +td.dataset.c;
        if (v !== String(g.v[r][c] ?? '').trim()) { if (kind === 'overtime' && v && !isFinite(+v)) { toast('오버타임은 숫자만 붙여넣을 수 있어요'); return; } jobs.push({ r, c, v, was: g.v[r][c] }); }
        td = niceNext(td, [0, 1]); }
      rowTd = rowTd && niceNext(rowTd, [1, 0]); if (!rowTd) break; }
    if (!jobs.length) return; const bz = window.toast.busy ? window.toast.busy(`${jobs.length}칸 붙여넣는 중…`) : null; let bad = '';
    for (const f of jobs) { try { const j = await call({ kind, op: 'set', tab, r: f.r + 1, c: f.c + 1, v: f.v, was: f.was, label: '붙여넣기' }); if (j.conflict) bad = j.msg; else applySaved(s, tab, j); } catch (er) { bad = er.message; } }
    if (kind === 'offsheet') window.dispatchEvent(new Event('offchange'));
    bad ? (bz ? bz.fail(bad) : toast(bad)) : (bz ? bz.done(`${jobs.length}칸 붙여넣었어요`) : toast('붙여넣었어요'));
    const r0 = td0.dataset.r, c0 = td0.dataset.c; paint(kind); document.getElementById(KINDS[kind].host)?.querySelector(`td[data-r="${r0}"][data-c="${c0}"] button`)?.focus({ preventScroll: true });
  }
  function wireNice(kind, host) {
    const s = S[kind], g = s.grid[s.tab]; if (!g) return;
    host.querySelectorAll('.xn-body [data-sort]').forEach(b => b.onclick = () => { const k = b.dataset.sort, o = s.sort || {}; s.sort = o.k !== k ? { k, asc: k === 'name' } : o.asc === (k === 'name') ? { k, asc: !o.asc } : {}; paint(kind); host.querySelector(`.xn-body [data-sort="${k}"]`)?.focus(); }); // 같은 버튼 세 번째 = 원래 순서
    host.querySelectorAll('[data-blk]').forEach(b => b.onclick = () => { s.blk = +b.dataset.blk; s.blkTab = s.tab; s.anim = true; paint(kind); });
    const wrap = host.querySelector('.xn-body'); if (!wrap || !s.d.canEdit) return; const seen = {};
    // 위 색 버튼(빨강·초록·색 없음) = 마지막으로 누른 칸
    wrap.addEventListener('focusin', e => { const td = e.target.closest?.('td.xn-e'); if (!td) return; s.cur = [+td.dataset.r, +td.dataset.c]; wrap.querySelectorAll('td.xn-cur').forEach(x => x.classList.remove('xn-cur')); td.classList.add('xn-cur'); });
    host.querySelectorAll('.xs-tools [data-fill]').forEach(bt => { bt.onmousedown = e => e.preventDefault(); bt.onclick = () => { const cur = s.cur, t = cur && wrap.querySelector(`td.xn-e[data-r="${cur[0]}"][data-c="${cur[1]}"]`); if (!t) return toast('칠할 날짜 칸을 먼저 눌러 주세요');
      t.querySelector('input')?.blur(); fill(kind, g, [cur], bt.dataset.fill, cellLabel(g, cur[0], cur[1])); document.getElementById(KINDS[kind].host)?.querySelector(`td[data-r="${cur[0]}"][data-c="${cur[1]}"] button`)?.focus({ preventScroll: true }); }; }); blocks(g).forEach(b => b.people.forEach(p => b.dc.forEach(c => { const v = String(g.v[p.r][c] || '').trim(); if (v && v.length <= 6 && !/^-?[\d.]+$/.test(v)) seen[v] = (seen[v] || 0) + 1; })));
    const opts = kind === 'offsheet' ? [...new Set(['OFF', '대휴', 'Half', '연차', ...Object.keys(seen).sort((a, b) => seen[b] - seen[a])])].slice(0, 10) : [];
    window.UiKit.editableCells(wrap, 'td.xn-e,td.xn-e2', td => colName(+td.dataset.c) + (+(td.dataset.r ?? td.dataset.lr) + 1) + ' ' + (td.textContent.trim() || '빈칸'));
    wrap.onkeydown = e => { // 엑셀처럼: 방향키·Tab·Enter 이동, 바로 타자하면 그 글자로 입력 창
      const td = e.target.closest?.('td.xn-e, td.xn-e2'); if (!td || e.target.tagName !== 'BUTTON') return;
      if (td.classList.contains('xn-e') && clipKey(e, () => String(g.v[+td.dataset.r][+td.dataset.c] ?? ''), t => nicePaste(kind, g, td, t == null ? [['']] : tsv(t)))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key;
      const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Tab: [0, e.shiftKey ? -1 : 1] }[k];
      if (mv) { const t = niceNext(td, mv); if (t || k !== 'Tab') e.preventDefault(); t?.querySelector('button')?.focus(); }
      else if (k === 'F2') { e.preventDefault(); e.target.click(); }
      else if ((k === 'Delete' || k === 'Backspace') && td.classList.contains('xn-e')) { e.preventDefault(); const r = +td.dataset.r, c = +td.dataset.c; if (!String(g.v[r][c] ?? '').trim()) return; // 고른 칸 비우기(엑셀처럼)
        putLater(kind, g, r, c, '', cellLabel(g, r, c)); if (kind === 'overtime' && (g.n || {})[r + ',' + c]) { delete g.n[r + ',' + c]; later(kind, () => call({ kind, op: 'note', tab: s.tab, r: r + 1, c: c + 1, note: '', label: cellLabel(g, r, c) })); }
        paint(kind); document.getElementById(KINDS[kind].host)?.querySelector(`td[data-r="${r}"][data-c="${c}"] button`)?.focus({ preventScroll: true }); }
      else if (k.length === 1 && k !== ' ') { e.preventDefault(); if (kind === 'overtime' && td.classList.contains('xn-e')) return inlineEdit(kind, td, g, k); e.target.click(); const i = document.querySelector('.xn-pop input'); if (i) i.value = k; }
      else if (k === 'Process' || e.keyCode === 229) e.target.click();
    };
    if (kind === 'overtime') { // 더블클릭 = 출근 시각(지각), 오른쪽 클릭 = 색·입력 창
      wrap.ondblclick = e => { const td = e.target.closest('td.xn-e'); if (!td) return; e.preventDefault(); td._cancel?.(); arriveEdit(kind, td, g); };
      wrap.oncontextmenu = e => { const td = e.target.closest('td.xn-e'); if (!td) return; e.preventDefault(); td._cancel?.(); const r = +td.dataset.r, c = +td.dataset.c, w = otWhere(g, r, c); popEdit(kind, td, [{ r, c, was: g.v[r][c], title: w ? `${w.b.mo}/${w.day} ${w.p.name}` : cellLabel(g, r, c), label: '', num: true }], []); };
    }
    wrap.onclick = e => {
      const td = e.target.closest('td.xn-e, td.xn-e2'); if (!td) return; const c = +td.dataset.c;
      if (kind === 'overtime' && td.classList.contains('xn-e')) return inlineEdit(kind, td, g);
      if (td.classList.contains('xn-e')) { const r = +td.dataset.r, b = blocks(g).find(x => x.r === s.blk) || {}, day = (b.dc || []).indexOf(c) + 1, nm = (b.people || []).find(p => p.r === r)?.name || '';
        popEdit(kind, td, [{ r, c, was: g.v[r][c], title: `${b.mo}/${day} ${nm}`, label: '', num: kind === 'overtime' }], opts); }
      else { const r = +td.dataset.lr, nm = String(g.v[r][leaveSecs(g).find(x => x.people.some(p => p.r === r))?.nc] || ''), m = td.dataset.m || '이월';
        popEdit(kind, td, [{ r: r + 1, c, was: g.v[r + 1][c], title: `${nm} ${m}`, label: '사용', num: true }, { r, c, was: g.v[r][c], title: `${nm} ${m}`, label: '발생', num: true }], []); }
    };
  }

  addEventListener('leavechange', () => {
    const s = S.offsheet; s.epoch++; s.at = 0; s.updated.clear(); s.flights.clear(); s.loadingKey = null;
    // 기존 화면을 보존하되 연차 집계·편집 데이터는 다음 열기 때 다시 읽는다.
    Object.values(s.grid).forEach(g => delete g._lm);
    if (visible('offsheet')) load('offsheet', s.tab);
  }); // 연월차 캘린더에서 바꾸면 오프표도 다시 불러오기
  // ---------- 오버타임 관리자 분석: 연간·월별·인원별 통계, 1.5배 급여 대상 환산 ----------
  const hm = n => mins(Math.round(n)) || '0분';
  function otAgg(g) {
    const ppl = {}, mon = {};
    blocks(g).forEach(b => { mon[b.mo] = mon[b.mo] || { plus: 0, minus: 0 };
      b.people.forEach(p => { const x = ppl[p.name] = ppl[p.name] || { name: p.name, m: {}, plus: 0, minus: 0, days: 0 };
        b.dc.forEach(c => { const n = +String(g.v[p.r][c] ?? '').replace(/,/g, ''); if (!String(g.v[p.r][c] ?? '').trim() || !isFinite(n) || !n) return;
          x.m[b.mo] = (x.m[b.mo] || 0) + n; if (n > 0) { x.plus += n; x.days++; mon[b.mo].plus += n; } else { x.minus += n; mon[b.mo].minus += n; } }); }); });
    return { ppl: Object.values(ppl), mon, months: blocks(g).map(b => b.mo).filter((m, i, a) => a.indexOf(m) === i) };
  }
  function otStatsHtml(s, g) {
    const A = otAgg(g); if (!A.months.length) return '';
    const p15 = new Set(s.d.pay15 || []), wage = +(localStorage.otWage || 0) || 0, yr = (g.name.match(/20\d\d/) || [''])[0];
    const so = s.ssort || { k: 'plus' }, sv = (p, k) => k === 'name' ? p.name : k === 'avg' ? p.plus / Math.max(1, Object.keys(p.m).filter(x => p.m[x] > 0).length) : /^m\d+$/.test(k) ? p.m[k.slice(1)] || 0 : p[k];
    const ppl = A.ppl.filter(p => p.plus || p.minus).sort((a, b) => { const x = sv(a, so.k), y = sv(b, so.k), r = typeof x === 'string' ? y.localeCompare(x, 'ko') : y - x; return so.asc ? -r : r; }), tot = ppl.reduce((a, p) => a + p.plus, 0), net = ppl.reduce((a, p) => a + p.plus + p.minus, 0);
    const act = A.months.filter(m => A.mon[m].plus), p15m = ppl.filter(p => p15.has(p.name)).reduce((a, p) => a + p.plus, 0);
    const maxM = Math.max(1, ...A.months.map(m => A.mon[m].plus)), maxC = Math.max(1, ...ppl.flatMap(p => Object.values(p.m).map(Math.abs)));
    const p15By = m => ppl.filter(p => p15.has(p.name)).reduce((a, p) => a + Math.max(0, p.m[m] || 0), 0);
    const won = n => Math.round(n).toLocaleString('ko-KR') + '원';
    return `<section class="lv-panel ot-stats" aria-label="오버타임 분석"><div class="ot-h"><div><h2>오버타임 분석 <small>${esc(yr)}년 · 관리자만</small></h2><p class="muted">숫자는 분 단위 기록을 합친 값이에요. 마이너스(조퇴·지각 차감)는 따로 모아요.</p></div>
      <label class="ot-wage">시급 <input type="number" min="0" step="10" inputmode="numeric" value="${wage || ''}" placeholder="입력 시 비용 계산" aria-label="시급(원)"><span>원</span></label></div>
      <div class="cd-kpis ot-kpis"><div><dt>총 오버타임</dt><dd>${hm(tot)}</dd></div><div><dt>차감 반영 순 시간</dt><dd>${hm(net)}</dd></div><div><dt>월평균</dt><dd>${hm(act.length ? tot / act.length : 0)}</dd></div><div><dt>1인 평균</dt><dd>${hm(ppl.length ? tot / ppl.length : 0)}</dd></div>
        <div class="ot-k15"><dt>1.5배 대상 OT</dt><dd>${hm(p15m)}</dd><small>지급 환산 ${hm(p15m * 1.5)}${wage ? ` · 약 ${won(p15m / 60 * 1.5 * wage)}` : ''}</small></div><div><dt>대휴 대상 OT</dt><dd>${hm(tot - p15m)}</dd><small>8시간=1일 · 약 ${((tot - p15m) / 480).toFixed(1)}일</small></div></div>
      <h3 class="ot-sub">월별 합계</h3><div class="ot-bars" role="img" aria-label="월별 오버타임">${A.months.map(m => { const v = A.mon[m].plus, a = p15By(m); return `<div class="ot-bar" title="${m}월 ${hm(v)} (1.5배 대상 ${hm(a)})"><span class="ot-bv">${v ? Math.round(v / 60) + 'h' : ''}</span><i style="height:${(v / maxM) * 100}%"><b style="height:${v ? (a / v) * 100 : 0}%"></b></i><em>${m}월</em></div>`; }).join('')}</div>
      <div class="ot-legend"><span><i class="a"></i>1.5배 대상</span><span><i></i>대휴 대상</span></div>
      <h3 class="ot-sub">인원별 <small class="muted">1.5배 칸을 체크하면 대상에 넣어요</small></h3>
      <div class="xn-wrap"><table class="xn-tbl ot-tbl"><thead><tr>${(() => { const th = (k, lab, cls = '') => `<th scope="col"${cls ? ` class="${cls}"` : ''}${so.k === k ? ` aria-sort="${so.asc ? 'ascending' : 'descending'}"` : ''}><button type="button" class="xn-sort" data-ssort="${k}">${lab}${so.k === k ? `<i aria-hidden="true">${so.asc ? '▲' : '▼'}</i>` : ''}</button></th>`;
        return th('name', '이름', 'xn-name') + '<th scope="col">1.5배</th>' + A.months.map(m => th('m' + m, `<b>${m}월</b>`)).join('') + th('plus', '합계', 'xn-side') + th('avg', '월평균') + th('days', '일수') + th('minus', '차감'); })()}<th scope="col">${wage ? '예상 비용' : '환산'}</th></tr></thead><tbody>
      ${ppl.map(p => { const on = p15.has(p.name), mcount = Object.keys(p.m).filter(k => p.m[k] > 0).length; return `<tr><th scope="row"><span>${esc(p.name)}${gone(p.name) ? '<em class="xn-out">(퇴)</em>' : ''}</span></th><td><label class="ot-chk"><input type="checkbox" data-p15="${esc(p.name)}"${on ? ' checked' : ''} aria-label="${esc(p.name)} 1.5배 급여 대상"></label></td>
        ${A.months.map(m => { const v = p.m[m] || 0; return `<td class="ot-heat${v < 0 ? ' neg' : ''}" style="--a:${v > 0 ? (0.08 + 0.6 * v / maxC).toFixed(2) : 0}" title="${m}월 ${hm(v)}">${v ? (Math.abs(v) >= 60 ? (v / 60).toFixed(1).replace(/\.0$/, '') + 'h' : v + '분') : ''}</td>`; }).join('')}
        <td class="xn-side ot-sum">${hm(p.plus)}</td><td>${hm(mcount ? p.plus / mcount : 0)}</td><td>${p.days}</td><td class="${p.minus ? 'neg' : 'muted'}">${p.minus ? hm(p.minus) : '-'}</td><td>${on ? (wage ? won(p.plus / 60 * 1.5 * wage) : hm(p.plus * 1.5)) : `<span class="muted">대휴 ${(p.plus / 480).toFixed(1)}일</span>`}</td></tr>`; }).join('') || `<tr><td colspan="${A.months.length + 7}" class="muted">기록이 아직 없어요</td></tr>`}</tbody></table></div></section>`;
  }
  function wireStats(kind, host) {
    const s = S[kind], box = host.querySelector('.ot-stats'); if (!box) return;
    box.querySelectorAll('[data-ssort]').forEach(b => b.onclick = () => { const k = b.dataset.ssort, o = s.ssort || { k: 'plus' }; s.ssort = { k, asc: o.k === k ? !o.asc : k === 'name' || k === 'minus' }; paint(kind); host.querySelector(`[data-ssort="${k}"]`)?.focus(); });
    const w = box.querySelector('.ot-wage input'); w.onchange = () => { try { localStorage.otWage = w.value.trim(); } catch {} paint(kind); };
    box.querySelectorAll('[data-p15]').forEach(c => c.onchange = async () => {
      const set = new Set(s.d.pay15 || []); c.checked ? set.add(c.dataset.p15) : set.delete(c.dataset.p15); const was = s.d.pay15; s.d.pay15 = [...set]; paint(kind);
      const bz = window.toast.busy ? window.toast.busy('저장하는 중…') : null;
      try { s.d.pay15 = (await call({ kind, op: 'pay15', names: s.d.pay15 })).pay15; bz?.done(`${c.dataset.p15}님을 1.5배 대상${c.checked ? '에 넣었어요' : '에서 뺐어요'}`); }
      catch (er) { s.d.pay15 = was; bz ? bz.fail(er.message) : toast(er.message); } paint(kind); });
  }

  window.SheetHub = {
    reload(kind) { const s = S[kind]; return load(kind, s.tab, true); },
    async prepare(kind, stillIdle) {
      const s = S[kind];
      if (!canRead(kind) || s.d) return;
      await load(kind, s.tab);
      // 같은 메뉴의 연차 장부만 한 번 준비한다. 연간 오프표는 메뉴를 실제로 열기 전에는 읽지 않는다.
      if (S[kind] !== s || kind !== 'offsheet' || !stillIdle?.() || !s.d?.ready) return;
      const tab = (s.tab.match(/^20\d\d/) || [''])[0] + '연차';
      if (!(s.d.tabs || []).includes(tab) || s.grid[tab]) return;
      try { const j = await read(kind, tab); if (j && accept(kind, j)) paint(kind); } catch {}
    },
    clear(kind) { for (const k of kind ? [kind] : Object.keys(KINDS)) { clearTimeout(S[k].yearTimer); clearTimeout(S[k].auxTimer); S[k] = empty(); hostOf(k)?.replaceChildren(); } },
    open(kind) {
      if (!canRead(kind)) return;
      const s = S[kind], h = hostOf(kind);
      if (!h.firstElementChild || h.dataset.sheetTab !== s.tab || !h.querySelector('.xs-panel,.xs-empty')) paint(kind);
      const at = s.grid[s.tab] ? s.updated.get(s.tab) || 0 : s.at;
      if (!s.d || Date.now() - at > TTL) return load(kind, s.tab);
      if (s.grid[s.tab]?.part) continueYear(kind, s.tab);
    },
  };
})();
