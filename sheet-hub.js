// 오버타임 · 오프표(연차): 원래 엑셀 양식(구글 시트로 옮긴 것)을 그대로 그려 보고·입력하고, 입력된 그대로 .xlsx 로 내려받기
// 오버타임: 마케팅팀 외 전 직원 보기 · 수정은 차가영 실장님만 / 오프표: 전 직원 입력 · 입력·수정 기록은 관리자만
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => window.toast?.(m);
  const call = async body => { const j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ code: localStorage.accessCode || '', action: 'xsheet', ...body }) })).json(); if (j.error) throw new Error(j.error); return j; };
  const colName = c => { let s = ''; c++; while (c) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26; } return s; };
  const KINDS = {
    overtime: { title: '오버타임', host: 'overtimeHub', sub: '원래 엑셀 양식 그대로 · 마케팅팀 외 전 직원 보기 · 수정은 차가영 실장님만', ro: '보기 전용이에요. 수정은 차가영 실장님만 할 수 있어요.' },
    offsheet: { title: '오프표 · 연차', host: 'offsheetHub', sub: '원래 엑셀 양식 그대로 · 모든 직원이 칸을 눌러 입력해요 · 누가 언제 바꿨는지는 관리자가 기록에서 봐요', ro: '' },
  };
  const S = {}; Object.keys(KINDS).forEach(k => { S[k] = { d: null, grid: {}, tab: '', err: '', busy: false, log: null, logOpen: false, at: 0 }; });

  async function load(kind, tab, fresh) {
    const s = S[kind]; if (s.busy) return; s.busy = true; if (tab) s.tab = tab;
    try {
      const j = await call({ kind, op: 'load', tab: s.tab || '' }); s.d = j; s.err = ''; s.at = Date.now();
      if (j.grid) { s.grid[j.grid.name] = j.grid; s.tab = j.grid.name; }
      if (!fresh) s.jump = true;
    } catch (e) { s.err = e.message; if (s.d) toast(e.message); }
    s.busy = false; paint(kind);
  }

  function paint(kind) {
    const K = KINDS[kind], s = S[kind], host = document.getElementById(K.host); if (!host || host.closest('.hidden')) return;
    const d = s.d, head = `<header class="lv-head"><div><h1>${K.title}</h1><p>${K.sub}</p></div>`;
    if (!d) { host.innerHTML = head + '</header>' + (s.err ? `<p class="muted">${esc(s.err)}</p>` : window.SKEL(8)); return; }
    if (!d.ready) {
      host.innerHTML = head + `</header><section class="lv-panel xs-empty">${d.mgr ? `<h2>처음 한 번, 원래 엑셀 파일을 올려 주세요</h2><p class="muted">올린 파일이 구글 시트로 바뀌어 저장되고, 이 화면에 같은 모양으로 보여요. 직원 정보가 있어 서버(구글 시트)에만 두고 공개 저장소에는 남기지 않아요.</p><label class="primary xs-up">엑셀 파일 고르기<input type="file" accept=".xlsx,.xls" hidden></label>` : '<p class="muted">관리자가 양식을 올리면 여기서 볼 수 있어요.</p>'}</section>`;
      wireUpload(kind, host); return;
    }
    const g = s.grid[s.tab], ow = host.querySelector('.xs-wrap'), keep = ow && ow.dataset.tab === s.tab ? [ow.scrollTop, ow.scrollLeft] : null;
    host.innerHTML = head + `<span class="sk-acts">${d.mgr ? '<button type="button" class="tc-refresh xs-logbtn" aria-expanded="' + s.logOpen + '">입력·수정 기록</button>' : ''}<button type="button" class="tc-refresh xs-dl">엑셀 내려받기</button><button type="button" class="tc-refresh xs-reload">새로고침</button>${d.mgr ? `<details class="xs-more"><summary class="tc-refresh" aria-label="관리 메뉴">⋯</summary><div class="xs-menu">${d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">원본 구글 시트 ↗</a>` : ''}<label>엑셀 양식 다시 올리기<input type="file" accept=".xlsx,.xls" hidden></label></div></details>` : ''}</span></header>
      ${s.logOpen ? `<section class="lv-panel lv-log xs-log"><h2>입력·수정 기록 <small>최근 300건 · 관리자만</small></h2><div class="xs-log-body">${logHtml(s.log)}</div></section>` : ''}
      <section class="lv-panel xs-panel"><div class="xs-tools"><div class="tr-tabs" role="tablist" aria-label="탭">${(d.tabs || []).map(t => `<button type="button" role="tab" data-tab="${esc(t)}" aria-selected="${t === s.tab}">${esc(t)}</button>`).join('')}</div>
        <p class="muted xs-note">${d.canEdit ? '칸을 누르면 바로 입력돼요. 회색 합계 칸은 자동 계산이에요. Enter 저장 · Esc 취소' : esc(K.ro)}</p></div>
        <div class="xs-wrap" data-tab="${esc(s.tab)}" tabindex="0" aria-label="${esc(K.title)} ${esc(s.tab)} 표">${g ? gridHtml(g, d.canEdit) : window.SKEL(8)}</div></section>`;
    wire(kind, host);
    if (keep && !s.jump) { const w = host.querySelector('.xs-wrap'); w.scrollTop = keep[0]; w.scrollLeft = keep[1]; }
    if (g && s.jump) { s.jump = false; jumpToMonth(host, g); }
  }
  const logHtml = log => !log ? window.SKEL(5) : `<div class="lv-table-wrap"><table class="lv-table lv-logt"><thead><tr><th scope="col">시각</th><th scope="col">탭</th><th scope="col">위치</th><th scope="col">이전</th><th scope="col">이후</th><th scope="col">입력한 사람</th></tr></thead><tbody>${log.map(x => `<tr><td>${esc(x.at.slice(5, 16).replace('-', '/'))}</td><td>${esc(x.tab)}</td><td>${esc(x.label || x.a1)} <small class="muted">${esc(x.a1)}</small></td><td>${x.was ? esc(x.was) : '<span class="muted">빈칸</span>'}</td><td>${x.v ? `<b>${esc(x.v)}</b>` : '<span class="lg-act del">지움</span>'}</td><td>${esc(window.staffLabel?.(x.by) || x.by)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">아직 기록이 없어요. 이제부터 입력·수정이 여기 쌓여요.</td></tr>'}</tbody></table></div>`;

  function gridHtml(g, canEdit) {
    const F = new Set(g.f), cover = new Set(), span = {};
    g.m.forEach(([r, c, rs, cs]) => { span[r + ',' + c] = [rs, cs]; for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) if (i || j) cover.add((r + i) + ',' + (c + j)); });
    let h = `<table class="xs-grid"><colgroup><col class="xs-rh">${g.w.map(w => `<col style="width:${Math.max(18, Math.round(w * 0.9))}px">`).join('')}</colgroup><thead><tr><th></th>${g.w.map((_, c) => `<th scope="col">${colName(c)}</th>`).join('')}</tr></thead><tbody>`;
    for (let r = 0; r < g.rows; r++) {
      h += `<tr><th scope="row">${r + 1}</th>`;
      for (let c = 0; c < g.cols; c++) {
        const k = r + ',' + c; if (cover.has(k)) continue;
        const st = g.s[k], sp = span[k], f = F.has(k), v = g.v[r][c];
        const css = st ? `${st[0] ? `background:${st[0]};` : ''}${st[1] ? `color:${st[1]};` : ''}${st[2] ? 'font-weight:700;' : ''}${st[3] ? `text-align:${st[3]};` : ''}` : '';
        h += `<td data-r="${r}" data-c="${c}"${sp ? ` rowspan="${sp[0]}" colspan="${sp[1]}"` : ''}${css ? ` style="${css}"` : ''} class="${f ? 'xs-f' : canEdit ? 'xs-e' : ''}${/^-\d/.test(v) ? ' xs-neg' : ''}">${esc(v)}</td>`;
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
  function suggest(g) { // 이 탭에 자주 쓰인 짧은 글자(OFF·대휴·Half…)를 입력 추천으로
    const n = {}; g.v.forEach((row, r) => row.forEach((v, c) => { v = String(v).trim(); if (v && v.length <= 6 && !/^-?[\d.,/]+$/.test(v) && !g.f.includes(r + ',' + c)) n[v] = (n[v] || 0) + 1; }));
    return Object.keys(n).filter(k => n[k] > 1).sort((a, b) => n[b] - n[a]).slice(0, 12);
  }

  function wire(kind, host) {
    const s = S[kind];
    host.querySelector('.xs-reload').onclick = () => { s.grid = {}; load(kind, s.tab, true); };
    host.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { s.tab = b.dataset.tab; if (s.grid[s.tab]) { s.jump = true; paint(kind); } else { paint(kind); s.d && load(kind, s.tab); } });
    host.querySelector('.xs-dl').onclick = async e => {
      const b = e.currentTarget; b.disabled = true; b.textContent = '만드는 중…';
      try { const j = await call({ kind, op: 'download' }), bin = atob(j.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = j.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4e3); toast('엑셀 파일을 내려받았어요'); }
      catch (er) { toast(er.message); }
      b.disabled = false; b.textContent = '엑셀 내려받기';
    };
    const lb = host.querySelector('.xs-logbtn'); if (lb) lb.onclick = async () => { s.logOpen = !s.logOpen; if (s.logOpen) { s.log = null; paint(kind); try { s.log = (await call({ kind, op: 'log' })).log; } catch (er) { toast(er.message); s.log = []; } } paint(kind); };
    wireUpload(kind, host);
    const g = s.grid[s.tab]; if (!g || !s.d.canEdit) return;
    const wrap = host.querySelector('.xs-wrap'), opts = suggest(g);
    wrap.onclick = e => { const td = e.target.closest('td.xs-e'); if (!td || td.querySelector('input')) return; edit(kind, td, g, opts); };
  }
  function edit(kind, td, g, opts) {
    const s = S[kind], r = +td.dataset.r, c = +td.dataset.c, was = g.v[r][c], tab = s.tab;
    const id = 'xsdl-' + kind; let dl = document.getElementById(id); if (!dl) { dl = document.createElement('datalist'); dl.id = id; document.body.append(dl); } dl.innerHTML = opts.map(o => `<option value="${esc(o)}">`).join('');
    td.classList.add('xs-on'); td.innerHTML = `<input class="xs-in" value="${esc(was)}" list="${id}" maxlength="100" aria-label="${esc(cellLabel(g, r, c) || colName(c) + (r + 1))}">`;
    const inp = td.querySelector('input'); inp.focus(); inp.select(); let done = false;
    const finish = async save => {
      if (done) return; done = true; const v = inp.value.trim();
      if (!save || v === String(was).trim()) { td.classList.remove('xs-on'); td.textContent = was; return; }
      td.classList.add('xs-saving'); td.textContent = v;
      try {
        const j = await call({ kind, op: 'set', tab, r: r + 1, c: c + 1, v, was, label: cellLabel(g, r, c) });
        if (j.conflict) { toast(j.msg); g.v[r][c] = j.was; }
        else { if (j.grid) s.grid[tab] = j.grid; toast(`${cellLabel(g, r, c) || colName(c) + (r + 1)} 저장했어요`); }
      } catch (er) { toast(er.message); }
      if (s.logOpen) s.log = null;
      paint(kind); if (s.logOpen) call({ kind, op: 'log' }).then(j => { s.log = j.log; paint(kind); }).catch(() => {});
    };
    inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); finish(true); } else if (e.key === 'Escape') finish(false); };
    inp.onblur = () => finish(true);
  }
  function wireUpload(kind, host) {
    host.querySelectorAll('input[type=file]').forEach(fi => fi.onchange = async () => {
      const f = fi.files[0]; if (!f) return;
      if (S[kind].d?.ready && !(await window.ask(`지금 화면의 양식이 「${f.name}」 내용으로 바뀌어요. 지금까지 시트는 구글 드라이브에 그대로 남아요.`, { title: '엑셀 양식을 다시 올릴까요?', ok: '올리기' }))) { fi.value = ''; return; }
      toast('올리는 중이에요. 잠시만 기다려 주세요');
      try { const b64 = await new Promise((ok, no) => { const rd = new FileReader(); rd.onload = () => ok(String(rd.result).split(',')[1]); rd.onerror = no; rd.readAsDataURL(f); });
        const j = await call({ kind, op: 'import', b64 }); const s = S[kind]; s.d = j; s.grid = {}; if (j.grid) { s.grid[j.grid.name] = j.grid; s.tab = j.grid.name; } s.jump = true; toast('양식을 올렸어요'); paint(kind); }
      catch (er) { toast(er.message); }
      fi.value = '';
    });
  }

  window.SheetHub = {
    open(kind) { paint(kind); const s = S[kind]; if (!s.d || Date.now() - s.at > 6e4) load(kind, s.tab); else s.jump = false; },
  };
})();
