// 광고 콜 DB: 왼쪽 = 콜 리스트(누르면 펼쳐서 바로 입력 → 원래 시트 칸에 저장), 오른쪽 = 예약률 분석
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => window.toast?.(m);
  const call = async body => { const j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ code: localStorage.accessCode || '', action: 'calls', ...body }) })).json(); if (j.error) throw new Error(j.error); return j; };
  const S = { d: null, camp: '', st: 'todo', q: '', open: '', at: 0, busy: false };
  const CALL_ST = ['수신', '부재', '거절', '재통 예정'];
  const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  let host;

  // 단계: 0 연락 전 · 1 연락 시도 · 2 상담 연결 · 3 예약 · 4 내원 (+ 거절·철회는 따로 표시)
  function stepOf(l) {
    if (l.kind === 'lc') { const m = l.m1; if (/철회/.test(l.lcState)) return { n: 0, off: '철회' }; if (/내원/.test(m)) return { n: 4 }; if (/예약/.test(m)) return { n: 3 }; if (/거절/.test(m)) return { n: 1, off: '거절' }; if (/부재|문발|미수신/.test(m)) return { n: 1 }; return { n: m ? 2 : 0 }; }
    const n = /^\d$/.test(l.step) ? +l.step : l.conv ? 4 : l.resv ? 3 : (l.s1 === '수신' || l.s2 === '수신') ? 2 : (l.s1 || l.s2) ? 1 : 0;
    return { n, off: n < 3 && (l.s1 === '거절' || l.s2 === '거절') ? '거절' : '' };
  }
  const STAGES = ['연락 전', '재연락 필요', '상담 진행', '예약 확정', '내원'];
  const label = l => { const s = stepOf(l); return s.off || (s.n === 3 && resvDate(l) && resvDate(l) < today() ? '내원 확인 필요' : STAGES[s.n]); };
  const tone = t => ({ '연락 전': 'new', '재연락 필요': 'wait', '상담 진행': 'talk', '예약 확정': 'ok', '내원': 'ok', '내원 확인 필요': 'wait', '거절': 'off', '철회': 'off' }[t] || '');
  const FILTERS = [['todo', '연락 전', l => stepOf(l).n === 0 && !stepOf(l).off], ['retry', '재연락', l => stepOf(l).n === 1 && !stepOf(l).off], ['talk', '상담 중', l => stepOf(l).n === 2], ['resv', '예약·내원', l => stepOf(l).n >= 3], ['off', '거절·철회', l => !!stepOf(l).off], ['all', '전체', () => true]];
  // 문의일시: "11/17 17:02"(연도 없음 → 탭 월로 추정) 또는 "2026-09-30 17:55:21"
  function atOf(l) {
    const s = l.at || ''; let m = s.match(/(20\d\d)\D(\d{1,2})\D(\d{1,2})\D+(\d{1,2}):(\d\d)/); if (m) return { d: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, h: +m[4] };
    m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d\d))?/); if (!m) return null;
    const now = today(), y = +now.slice(0, 4) - (+m[1] > +now.slice(5, 7) + 1 ? 1 : 0); return { d: `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`, h: m[3] ? +m[3] : null };
  }
  function resvDate(l) { const m = String(l.resv || '').match(/(?:(20\d\d)\D)?(\d{1,2})\D(\d{1,2})/); if (!m) return ''; return `${m[1] || today().slice(0, 4)}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; }

  async function load(fresh) {
    if (S.busy) return; S.busy = true;
    try { S.d = await call({ op: 'list', fresh: !!fresh }); S.at = Date.now(); paint(); } catch (e) { if (!S.d) host.innerHTML = `<p class="muted">${esc(e.message)}</p>`; else toast(e.message); }
    S.busy = false;
  }
  const scope = () => (S.d?.leads || []).filter(l => !S.camp || l.camp === S.camp);

  function paint() {
    if (!host) return; const d = S.d; if (!d) { host.innerHTML = window.SKEL(6); return; }
    const camps = [...new Set(d.leads.map(l => l.camp))], sc = scope(), q = S.q.trim().toLowerCase();
    const hit = l => !q || [l.name, l.phone, l.proc, l.m1, l.m2, l.camp].join(' ').toLowerCase().includes(q.replace(/-/g, '')) || l.phone.replace(/-/g, '').includes(q.replace(/-/g, ''));
    const f = FILTERS.find(x => x[0] === S.st) || FILTERS[0], rows = sc.filter(l => hit(l) && f[2](l)).sort((a, b) => (atOf(b)?.d || '').localeCompare(atOf(a)?.d || '') || (+b.no || 0) - (+a.no || 0));
    host.innerHTML = `<header class="lv-head"><div><h1>광고 콜 DB</h1><p>광고로 들어온 상담 신청이에요. 이름을 눌러 통화 결과를 적으면 원래 시트에 바로 저장돼요.</p></div><button type="button" class="tc-refresh cd-reload">새로고침</button></header>
      <div class="sc-who tr-agencies" role="tablist" aria-label="캠페인"><button type="button" role="tab" data-camp="" aria-pressed="${!S.camp}" aria-selected="${!S.camp}">전체 <small>${d.leads.length}</small></button>${camps.map(c => `<button type="button" role="tab" data-camp="${esc(c)}" aria-pressed="${S.camp === c}" aria-selected="${S.camp === c}">${esc(c)} <small>${d.leads.filter(l => l.camp === c).length}</small></button>`).join('')}</div>
      <div class="cd-split"><section class="lv-panel cd-list-panel" aria-label="콜 리스트">
        <div class="tr-tools"><div class="tr-tabs" role="tablist" aria-label="진행 상태">${FILTERS.map(([k, l, fn]) => `<button type="button" role="tab" data-st="${k}" aria-selected="${S.st === k}">${l} <small>${sc.filter(x => hit(x) && fn(x)).length}</small></button>`).join('')}</div>
        <input type="search" class="tr-q" placeholder="이름·번호·메모 검색" value="${esc(S.q)}" aria-label="검색"></div>
        <ul class="cd-list">${rows.map(item).join('') || '<li class="muted tc-empty">해당하는 고객이 없어요</li>'}</ul></section>
      <aside class="lv-panel cd-ana" aria-label="예약률 분석">${analysis(sc)}</aside></div>`;
    host.querySelectorAll('[data-camp]').forEach(b => b.onclick = () => { S.camp = b.dataset.camp; S.open = ''; paint(); });
    host.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { S.st = b.dataset.st; S.open = ''; paint(); });
    host.querySelector('.cd-reload').onclick = () => load(true);
    const qi = host.querySelector('.tr-q'); qi.oninput = () => { S.q = qi.value; const pos = qi.selectionStart; paint(); const n = host.querySelector('.tr-q'); n.focus(); n.setSelectionRange(pos, pos); };
    const list = host.querySelector('.cd-list');
    list.onclick = e => { const h = e.target.closest('.cd-head'); if (h && !e.target.closest('a')) { S.open = S.open === h.dataset.k ? '' : h.dataset.k; paint(); const o = host.querySelector('.cd-item.open'); o?.querySelector('input,button.cd-chip')?.focus({ preventScroll: true }); } };
    list.querySelectorAll('.cd-item.open').forEach(wireEdit);
  }
  const keyOf = l => `${l.src}|${l.tab}|${l.r}`;
  function item(l) {
    const k = keyOf(l), lb = label(l), op = S.open === k, a = atOf(l), wait = stepOf(l).n === 0 && !stepOf(l).off && a && (Date.now() - new Date(a.d + 'T00:00:00+09:00')) > 2 * 864e5;
    return `<li class="cd-item${op ? ' open' : ''}" data-k="${esc(k)}"><button type="button" class="cd-head" data-k="${esc(k)}" aria-expanded="${op}">
      <span class="cd-main"><b>${esc(l.name || '(이름 없음)')}</b><span class="cd-meta">${esc([l.at, l.when, l.proc].filter(Boolean).join(' · '))}</span></span>
      <span class="cd-side">${wait ? '<em class="tc-st off" title="문의 후 2일 넘게 연락 전">지연</em>' : ''}<em class="tc-st ${tone(lb)}">${esc(lb)}</em></span></button>
      ${op ? editor(l) : ''}</li>`;
  }
  function editor(l) {
    const ed = (S.d.edit || {})[l.kind] || [], has = k => ed.includes(k) && l.cols[k];
    const chips = k => `<div class="cd-chips" role="group" aria-label="${k === 's1' ? '1차' : '2차'} 통화">${CALL_ST.map(v => `<button type="button" class="cd-chip" data-f="${k}" data-v="${v}" aria-pressed="${l[k] === v}">${v}</button>`).join('')}</div>`;
    const resv = resvDate(l), rt = (String(l.resv).match(/(\d{1,2}):(\d\d)/) || [])[0] || '';
    return `<div class="cd-edit"><p class="cd-phone"><a href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${esc(l.phone)}</a>${l.ask ? `<span class="muted"> · ${esc(l.ask)}</span>` : ''}<small class="muted">${esc(l.camp)} · ${esc(l.tab)} ${l.r}행</small></p>
      ${has('s1') ? `<div class="cd-row"><span class="cd-lbl">1차 통화</span>${chips('s1')}</div>` : ''}
      ${has('m1') ? `<label class="cd-row"><span class="cd-lbl">${l.kind === 'lc' ? '콜 메모' : '1차 메모'}</span><input data-f="m1" value="${esc(l.m1)}" placeholder="통화 내용" maxlength="300"></label>` : ''}
      ${has('s2') ? `<div class="cd-row"><span class="cd-lbl">2차 통화</span>${chips('s2')}</div>` : ''}
      ${has('m2') ? `<label class="cd-row"><span class="cd-lbl">2차 메모</span><input data-f="m2" value="${esc(l.m2)}" placeholder="통화 내용" maxlength="300"></label>` : ''}
      ${has('resv') ? `<div class="cd-row"><span class="cd-lbl">예약 일정</span><span class="cd-resv"><input type="date" data-f="resvD" value="${resv}" aria-label="예약 날짜"><input type="time" data-f="resvT" value="${rt.padStart(5, '0')}" aria-label="예약 시간"></span></div>` : ''}
      ${has('conv') ? `<label class="cd-row cd-conv"><input type="checkbox" data-f="conv"${l.conv ? ' checked' : ''}> 내원 전환 (시술 받으심)</label>` : ''}
      <p class="cd-saved muted" aria-live="polite"></p></div>`;
  }
  function wireEdit(li) {
    const l = scope().find(x => keyOf(x) === li.dataset.k); if (!l) return; const note = li.querySelector('.cd-saved');
    const save = async (k, v) => {
      note.textContent = '저장 중…';
      try { const j = await call({ op: 'cell', src: l.src, tab: l.tab, r: l.r, c: l.cols[k], k, v }); const row = j.row || [], g = key => l.cols[key] ? String(row[l.cols[key] - 1] ?? '') : l[key];
        if (row.length) ['s1', 'm1', 's2', 'm2', 'resv', 'stage', 'step'].forEach(x => { l[x] = g(x).trim(); }); else if (k !== 'conv') { l[k] = v; l.step = ''; } l.conv = /^(true|1)$/i.test(g('conv')) || (k === 'conv' ? !!v : l.conv);
        note.textContent = '시트에 저장했어요'; const hd = li.querySelector('.cd-side .tc-st:last-child'); if (hd) { const lb = label(l); hd.textContent = lb; hd.className = 'tc-st ' + tone(lb); }
        li.querySelectorAll('.cd-chip').forEach(b => b.setAttribute('aria-pressed', l[b.dataset.f] === b.dataset.v)); host.querySelector('.cd-ana').innerHTML = analysis(scope()); }
      catch (e) { note.textContent = ''; toast(e.message); }
    };
    li.querySelectorAll('.cd-chip').forEach(b => b.onclick = () => save(b.dataset.f, l[b.dataset.f] === b.dataset.v ? '' : b.dataset.v));
    li.querySelectorAll('input[data-f="m1"],input[data-f="m2"]').forEach(i => { i.onchange = () => save(i.dataset.f, i.value.trim()); i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) i.blur(); }; });
    const dD = li.querySelector('[data-f=resvD]'), dT = li.querySelector('[data-f=resvT]');
    if (dD) dD.onchange = dT.onchange = () => save('resv', dD.value ? dD.value + (dT.value ? ' ' + dT.value : '') : '');
    const cv = li.querySelector('[data-f=conv]'); if (cv) cv.onchange = () => save('conv', cv.checked);
  }

  /* ---------- 분석: 같은 캠페인 범위. 한 가지 색(파랑) 막대 + 숫자, 마우스를 올리면 자세히 ---------- */
  const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
  const bar = (lbl, v, max, sub, tip) => `<div class="cd-bar" title="${esc(tip || '')}"><span class="cd-bl">${esc(lbl)}</span><span class="cd-track"><i style="width:${max ? Math.max(v / max * 100, v ? 2 : 0) : 0}%"></i></span><span class="cd-bv">${sub}</span></div>`;
  function analysis(ls) {
    const n = ls.length; if (!n) return '<h2 class="cd-ah">예약률 분석</h2><p class="muted">데이터가 없어요</p>';
    const st = ls.map(stepOf), ge = k => st.filter(s => s.n >= k).length, tried = ge(1), conn = ge(2), resv = ge(3), visit = ge(4), todo = st.filter(s => s.n === 0 && !s.off).length;
    const funnel = [['DB 유입', n], ['연락 시도', tried], ['상담 연결', conn], ['예약 확정', resv], ['내원 전환', visit]];
    const group = (keyFn, order) => { const g = {}; ls.forEach((l, i) => { const k = keyFn(l); if (k == null || k === '') return; (g[k] ||= { n: 0, c: 0, r: 0 }); g[k].n++; if (st[i].n >= 2) g[k].c++; if (st[i].n >= 3) g[k].r++; }); return (order || Object.keys(g)).filter(k => g[k]).map(k => [k, g[k]]); };
    const groupBars = (rows, maxN) => rows.map(([k, g]) => bar(k, g.r, Math.max(...rows.map(x => x[1].n)), `${pct(g.r, g.n)}% <small>${g.r}/${g.n}</small>`, `${k}: ${g.n}건 · 연결 ${g.c}건(${pct(g.c, g.n)}%) · 예약 ${g.r}건(${pct(g.r, g.n)}%)`)).join('');
    const camps = group(l => l.camp), whens = group(l => l.when), hours = group(l => { const a = atOf(l); if (!a || a.h == null) return ''; return a.h < 9 ? '새벽 0~9시' : a.h < 13 ? '오전 9~13시' : a.h < 18 ? '오후 13~18시' : '저녁 18~24시'; }, ['새벽 0~9시', '오전 9~13시', '오후 13~18시', '저녁 18~24시']);
    const db = ls.filter(l => l.kind === 'db'), miss1 = db.filter(l => l.s1 === '부재'), rec2 = miss1.filter(l => l.s2 === '수신').length;
    const days = []; for (let i = 13; i >= 0; i--) { const x = new Date(Date.now() + 9 * 36e5 - i * 864e5).toISOString().slice(0, 10); days.push([x, ls.filter(l => atOf(l)?.d === x).length]); }
    const dmax = Math.max(1, ...days.map(d => d[1]));
    return `<h2 class="cd-ah">예약률 분석 <small>${esc(S.camp || '전체 캠페인')}</small></h2>
      <div class="cd-kpis"><div><dt>DB</dt><dd>${n}</dd></div><div title="연락 시도한 사람 중 통화가 된 비율"><dt>연결률</dt><dd>${pct(conn, tried)}<small>%</small></dd></div><div title="DB 전체 중 예약까지 간 비율"><dt>예약률</dt><dd>${pct(resv, n)}<small>%</small></dd></div><div title="통화가 된 사람 중 예약한 비율"><dt>상담→예약</dt><dd>${pct(resv, conn)}<small>%</small></dd></div></div>
      ${todo ? `<p class="cd-alert">아직 연락 전 <b>${todo}명</b> · 빨리 연락할수록 연결률이 높아요</p>` : ''}
      <h3 class="cd-sh">전환 퍼널</h3><div class="cd-funnel">${funnel.map(([k, v], i) => bar(k, v, n, `${v}${i ? ` <small>${pct(v, funnel[i - 1][1])}%</small>` : ''}`, i ? `${funnel[i - 1][0]} → ${k}: ${pct(v, funnel[i - 1][1])}% (DB 대비 ${pct(v, n)}%)` : `${k} ${v}건`)).join('')}</div>
      ${camps.length > 1 ? `<h3 class="cd-sh">캠페인별 예약률</h3>${groupBars(camps)}` : ''}
      <h3 class="cd-sh">희망 시기별 예약률</h3>${groupBars(whens) || '<p class="muted">희망 시기 칸이 없어요</p>'}
      <h3 class="cd-sh">문의 시간대별 예약률</h3>${groupBars(hours)}
      ${miss1.length ? `<h3 class="cd-sh">2차 콜 효과</h3><p class="cd-note">1차 부재 <b>${miss1.length}명</b> 중 2차에 <b>${rec2}명</b> 통화 (${pct(rec2, miss1.length)}%) · 부재 고객은 한 번 더 걸 가치가 있어요</p>` : ''}
      <h3 class="cd-sh">최근 2주 유입</h3><div class="cd-cols" role="img" aria-label="최근 2주 일별 DB 유입">${days.map(([d, v]) => `<span title="${+d.slice(5, 7)}/${+d.slice(8)} · ${v}건"><i style="height:${v / dmax * 100}%"></i><small>${d === today() ? '오늘' : +d.slice(8)}</small></span>`).join('')}</div>`;
  }

  window.CallsHub = { reload: () => load(true), open() { host = document.getElementById('callsHub'); paint(); if (!S.d || Date.now() - S.at > 6e4) load(); } };
})();
