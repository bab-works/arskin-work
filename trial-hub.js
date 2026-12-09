// 체험단: 대행사별 페이지 → 시트 → 탭. 칸을 눌러 바로 고치면 구글 시트에 즉시 저장
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => window.toast?.(m);
  const call = async body => { const j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ code: localStorage.accessCode || '', action: 'trial', ...body }) })).json(); if (j.error) throw new Error(j.error); return j; };
  const mem = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('trial:' + k) || 'null'); localStorage.setItem('trial:' + k, JSON.stringify(v)); } catch { return null; } };
  const S = { sheets: mem('sheets') || [], admin: false, agency: mem('agency') ?? '', id: '', tab: {}, data: null, q: '', seq: 0, view: mem('view') === 'table' ? 'table' : 'list', when: 'soon', month: '' };
  let host;
  const composing = new WeakSet();
  const fragment = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };
  // 바뀐 콘텐츠만 갈아 끼우고, 입력 중인 요소는 DOM에서 분리하지 않는다.
  function paintAround(parent, next, keep, slot) {
    if (!keep || !slot) { parent.replaceChildren(next); return; }
    const children = [...next.childNodes], at = children.indexOf(slot);
    [...parent.childNodes].forEach(n => { if (n !== keep) n.remove(); });
    keep.before(...children.slice(0, at)); keep.after(...children.slice(at + 1));
  }
  function paintSearch(body, html, repaint) {
    const next = fragment(html), tools = body.querySelector(':scope > .tr-tools'), nextTools = next.querySelector('.tr-tools');
    const q = tools?.querySelector('.tr-q'), nextQ = nextTools.querySelector('.tr-q');
    if (q) {
      paintAround(tools, nextTools, q, nextQ); paintAround(body, next, tools, nextTools);
      if (!composing.has(q) && q.value !== S.q) q.value = S.q;
      return;
    }
    body.replaceChildren(next);
    const commit = () => { if (S.q !== nextQ.value) { S.q = nextQ.value; repaint(); } };
    nextQ.addEventListener('compositionstart', () => composing.add(nextQ));
    nextQ.addEventListener('compositionend', () => { composing.delete(nextQ); commit(); });
    nextQ.addEventListener('input', e => { if (!e.isComposing && !composing.has(nextQ)) commit(); });
  }

  // 머리글 = 위쪽 8줄 중 채워진 칸이 가장 많은 줄 (대행사마다 양식이 달라서)
  const headerIdx = rows => { let best = 0, n = -1; rows.slice(0, 8).forEach((r, i) => { const c = r.filter(String).length; if (c > n) { n = c; best = i; } }); return best; };
  console.assert(headerIdx([['', '내일'], ['No', '이름', '시술'], ['1', '김', '온다']]) === 1, 'headerIdx');

  const agencies = () => [...new Set(S.sheets.map(s => s.agency))];
  const mine = () => S.sheets.filter(s => s.agency === S.agency);

  function frame(keepPanel = false) {
    const oldAgency = S.agency, oldId = S.id;
    const ags = agencies(); if (S.view === 'table' ? !ags.includes(S.agency) : S.agency && !ags.includes(S.agency)) S.agency = S.view === 'table' ? ags[0] || '' : '';
    const list = mine(); if (!list.some(s => s.id === S.id)) S.id = list[0]?.id || '';
    const next = fragment(`<header class="lv-head"><div><h1>체험단</h1><p>방문 일정을 누르면 바로 고칠 수 있어요. 구글 시트와 마케팅 공용 캘린더에 함께 반영돼요.</p></div><div class="seg tc-views" role="group" aria-label="보기">${[['list', '일정'], ['table', '원본 표']].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${S.view === k}" class="${S.view === k ? 'active' : ''}">${l}</button>`).join('')}</div>${S.admin ? '<button type="button" class="tr-add-btn" aria-expanded="false">시트 추가</button>' : ''}</header>
      ${S.admin ? `<form class="tr-add lv-form" hidden><input name="agency" placeholder="대행사 이름 (예: 메디힌트)" required maxlength="30" aria-label="대행사 이름"><input name="url" placeholder="구글 시트 주소" required aria-label="구글 시트 주소"><button class="primary">추가</button></form>` : ''}
      <div class="sc-who tr-agencies" role="group" aria-label="대행사">${S.view === 'table' || !ags.length ? '' : `<button type="button" data-ag="" aria-pressed="${!S.agency}">전체</button>`}${ags.map(a => `<button type="button" data-ag="${esc(a)}" aria-pressed="${a === S.agency}" style="--pc:${agColor(a)}"><i class="lv-dot"></i>${esc(a)}</button>`).join('') || '<p class="muted">등록된 체험단 시트가 없어요</p>'}</div>
      ${S.view === 'table' && list.length > 1 ? `<div class="tr-sheets" role="group" aria-label="시트">${list.map(s => `<button type="button" data-id="${esc(s.id)}" aria-pressed="${s.id === S.id}">${esc(s.title)}</button>`).join('')}</div>` : ''}
      <section class="lv-panel tr-panel"><div class="tr-body">${window.SKEL(5)}</div></section>`);
    const keep = keepPanel && oldAgency === S.agency && oldId === S.id ? host.querySelector(':scope > .tr-panel') : null;
    paintAround(host, next, keep, next.querySelector('.tr-panel'));
    host.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => { S.agency = b.dataset.ag; mem('agency', S.agency); S.id = ''; S.q = ''; frame(); show(); });
    host.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.view = b.dataset.v; mem('view', S.view); S.q = ''; frame(); show(); });
    host.querySelectorAll('.tr-sheets [data-id]').forEach(b => b.onclick = () => { S.id = b.dataset.id; S.q = ''; frame(); load(); });
    const add = host.querySelector('.tr-add'), ab = host.querySelector('.tr-add-btn');
    if (ab) ab.onclick = () => { add.hidden = !add.hidden; ab.setAttribute('aria-expanded', !add.hidden); if (!add.hidden) add.agency.focus(); };
    if (add) add.onsubmit = async e => { e.preventDefault(); const f = e.target, btn = f.querySelector('button'); btn.disabled = true;
      try { const j = await call({ op: 'sheetAdd', agency: f.agency.value, url: f.url.value }); S.sheets = j.sheets; mem('sheets', S.sheets); S.agency = f.agency.value.trim(); S.id = ''; toast('시트를 추가했어요'); TE.load(true); frame(); show(); } catch (err) { toast(err.message); btn.disabled = false; } };
  }

  const show = () => { if (S.view !== 'table') return events(); load(); if (!TE.list) TE.get().then(() => S.view === 'table' && table()).catch(() => {}); };
  async function load(tab) {
    if (!S.id || S.view !== 'table') return; const key = S.id + '|' + (tab ?? S.tab[S.id] ?? ''), my = ++S.seq;
    const cached = mem('d:' + key); if (cached) { S.data = cached; table(); }
    try { const j = await call({ op: 'read', id: S.id, tab: tab ?? S.tab[S.id] ?? '' }); if (my !== S.seq) return; S.tab[S.id] = j.tab; S.data = j; mem('d:' + S.id + '|' + j.tab, j); table(); }
    catch (err) { if (my === S.seq && !cached) host.querySelector('.tr-body').innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
  }

  function table() {
    const d = S.data, body = host.querySelector('.tr-body'); if (!d || !body) return;
    const rows = d.rows || [], h = headerIdx(rows), head = rows[h] || [], cols = Math.max(head.length, ...rows.map(r => r.length), 1);
    const q = S.q.trim().toLowerCase(), cur = mine().find(s => s.id === S.id);
    const items = rows.map((r, i) => ({ r, i })).slice(h + 1).filter(({ r }) => r.some(String) && (!q || r.join(' ').toLowerCase().includes(q)));
    const blank = { r: [], i: rows.length, blank: true }; // 맨 아래 빈 줄 = 새로 적기
    const evTabs = new Set((TE.list || []).filter(e => e.sheet === S.id).map(e => e.tab)), tabs = evTabs.size ? d.tabs.filter(t => evTabs.has(t) || t === d.tab) : d.tabs; // 체험단 일정이 있는 탭만(바이럴·리뷰 탭 등은 숨김)
    paintSearch(body, `<div class="tr-tools">${tabs.length > 1 ? `<div class="tr-tabs" role="tablist" aria-label="탭">${tabs.map(t => `<button type="button" role="tab" data-tab="${esc(t)}" aria-selected="${t === d.tab}">${esc(t)}</button>`).join('')}</div>` : ''}
        <input type="search" class="tr-q" placeholder="이름·시술·날짜 검색" value="${esc(S.q)}" aria-label="검색"><span class="muted tr-count">${items.length}건</span>
        <a class="tr-open" href="${esc(d.url)}" target="_blank" rel="noopener">구글 시트</a>${S.admin && cur ? '<button type="button" class="tr-del">목록에서 빼기</button>' : ''}</div>
      <div class="tr-wrap"><table class="tr-table"><thead><tr>${Array.from({ length: cols }, (_, c) => `<th scope="col">${esc((head[c] || '').replace(/\n/g, ' '))}</th>`).join('')}</tr></thead>
      <tbody>${[...items, ...(q ? [] : [blank])].map(({ r, i, blank }) => `<tr${blank ? ' class="tr-new"' : ''}>${Array.from({ length: cols }, (_, c) => `<td data-r="${i + 1}" data-c="${c + 1}" tabindex="0"${blank && c === 0 ? ' data-ph="+ 새 줄"' : ''}>${esc(r[c] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`, table);
    body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { if (b.dataset.tab === d.tab) return; S.q = ''; body.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); body.querySelector('.tr-wrap').classList.add('loading'); load(b.dataset.tab); });
    const del = body.querySelector('.tr-del'); if (del) del.onclick = () => window.ask?.(`${cur.agency} · ${cur.title}`, { title: '체험단 목록에서 뺄까요?', ok: '빼기', danger: true }).then(async ok => { if (!ok) return; try { S.sheets = (await call({ op: 'sheetRemove', id: S.id })).sheets; mem('sheets', S.sheets); TE.load(true); frame(); show(); } catch (e) { toast(e.message); } });
    const tb = body.querySelector('tbody');
    tb.onclick = e => { const td = e.target.closest('td'); if (td) edit(td); };
    tb.onkeydown = e => { const td = e.target.closest('td'); if (td && e.key === 'Enter' && !td.isContentEditable) { e.preventDefault(); edit(td); } };
  }

  function edit(td) {
    if (td.isContentEditable) return;
    const before = td.textContent; td.contentEditable = 'plaintext-only'; td.classList.add('editing'); td.focus();
    const sel = getSelection(); sel.selectAllChildren(td);
    const done = async save => {
      td.onblur = td.onkeydown = null; td.contentEditable = 'false'; td.classList.remove('editing');
      const v = td.textContent.trim(); if (!save || v === before) { td.textContent = before; return; }
      td.classList.add('saving'); const { r, c } = td.dataset;
      try { const j = await call({ op: 'cell', id: S.id, tab: S.data.tab, r, c, v }); td.textContent = j.v;
        const row = (S.data.rows[r - 1] ||= []); row[c - 1] = j.v; mem('d:' + S.id + '|' + S.data.tab, S.data);
        if (td.closest('.tr-new')) table(); TE.dirty(); }
      catch (e) { td.textContent = before; toast(e.message); }
      td.classList.remove('saving');
    };
    td.onblur = () => done(true);
    td.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); td.blur(); } else if (e.key === 'Escape') { e.preventDefault(); done(false); } };
  }

  /* ---------- 방문 일정(모든 대행사): 서버가 시트마다 날짜·이름·시술 칸을 찾아 모아 줌 ---------- */
  const PAL = ['#3182f6', '#f04452', '#00b386', '#ff9f1a', '#8b5cf6', '#0ea5e9', '#e8598b', '#64748b'];
  const agColor = a => { const i = agencies().indexOf(a); return PAL[(i < 0 ? [...String(a)].reduce((h, c) => h + c.charCodeAt(0), 0) : i) % PAL.length]; };
  const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  const TE = {
    list: mem('ev'), intake: [], sources: [], at: 0, p: null, subs: new Set(),
    load(fresh) { if (this.p && !fresh) return this.p; this.p = call({ op: 'events', fresh: !!fresh }).then(j => { this.list = j.events || []; this.intake = j.intake || []; this.sources = j.sources || []; this.at = Date.now(); mem('ev', this.list); this.subs.forEach(f => f()); return this.list; }).catch(e => { this.p = null; throw e; }); return this.p; },
    get(maxAge = 3e5) { if (this.list && Date.now() - this.at < maxAge) return Promise.resolve(this.list); return this.load(false); },
    dirty() { this.at = 0; this.p = null; }
  };
  window.TrialEvents = TE;
  const STATUS_TONE = s => /완료|업로드\s*o|^o$|발행|게시/i.test(s) ? 'done' : /취소|노쇼|불참/.test(s) ? 'off' : s ? 'wait' : '';

  function events() {
    const body = host.querySelector('.tr-body'); if (!body) return;
    if (TE.list) paintEv(); else body.innerHTML = window.SKEL(5);
    TE.get(6e4).then(() => { if (S.view !== 'table') paintEv(); }).catch(e => { if (!TE.list) body.innerHTML = `<p class="muted">${esc(e.message)}</p>`; });
  }
  // 일정 보기: 위에 캘린더(월간·주간) → 아래 카드 목록. 둘 다 같은 대행사·검색 필터
  function paintEv() {
    const body = host.querySelector('.tr-body'); if (!body || S.view === 'table') return;
    const all = (TE.list || []).filter(e => !S.agency || e.agency === S.agency), q = S.q.trim().toLowerCase(), t = today();
    const hit = e => !q || [e.name, e.proc, e.sns, e.memo, e.status, e.agency, e.date].join(' ').toLowerCase().includes(q), found = all.filter(hit);
    const when = S.when, rows = found.filter(e => when === 'all' || (when === 'soon' ? e.date >= t : e.date < t)).sort((a, b) => { const k = (a.date + a.time).localeCompare(b.date + b.time); return when === 'past' ? -k : k; });
    const cnt = w => found.filter(e => w === 'all' || (w === 'soon' ? e.date >= t : e.date < t)).length;
    const pending = (TE.intake || []).filter(e => (!S.agency || e.agency === S.agency) && hit(e)), recent = all.filter(hit).sort((a,b) => b.r-a.r).slice(0,6);
    const sourceRows = (TE.sources || []).filter(x => !S.agency || x.agency === S.agency);
    const labels = { ready: '읽기 연결됨', unavailable: '읽기 실패 · 공유 권한 또는 파일 확인 필요', format: '이름 머리글을 찾지 못함', empty: '읽을 데이터 없음' };
    const intakeCard = (e,i,type) => `<li><button type="button" class="tc-intake-card" data-${type}="${i}"><b>${esc(e.name)}</b><span>${esc([e.agency,e.proc,e.status].filter(Boolean).join(' · '))}</span><small>${esc(e.date || e.rawDate || '날짜 미정')} · ${esc(e.tab)} ${e.r}행</small><em>${e.cols?.date ? (e.date ? '확인·수정' : '일정 잡기') : '정보 확인'}</em></button></li>`;
    paintSearch(body, `<div class="tr-tools tc-listtools"><input type="search" class="tr-q" placeholder="이름·시술·SNS 검색" value="${esc(S.q)}" aria-label="검색"><button type="button" class="tc-refresh" aria-label="시트에서 다시 불러오기">새로고침</button></div>
      <div class="tc-intake-grid"><section><h2>일정 잡기 <small>${pending.length}</small></h2><p class="muted">방문일이 비어 있거나 날짜 확인이 필요한 원본 행이에요.</p><ul>${pending.slice(0,S.pendingAll ? pending.length : 6).map((e,i)=>intakeCard(e,i,'pending')).join('') || '<li class="muted">일정 미정인 항목이 없어요.</li>'}</ul>${pending.length>6 ? `<button type="button" class="tc-pending-more">${S.pendingAll?'접기':'전체 '+pending.length+'건 보기'}</button>` : ''}</section>
      <section><h2>원본 표 하단 항목</h2><p class="muted">원본 행 번호가 큰 항목부터 표시해요. 등록 시각 순서는 아니에요.</p><ul>${recent.map((e,i)=>intakeCard(e,i,'recent')).join('') || '<li class="muted">표시할 정보가 없어요.</li>'}</ul></section></div>
      <details class="tc-sources" ${sourceRows.some(x=>x.status!=='ready')?'open':''}><summary>시트 연결 상태</summary><ul>${sourceRows.map(x=>`<li><b>${esc(x.agency)}</b> · ${esc(labels[x.status]||x.status)} <a href="https://docs.google.com/spreadsheets/d/${encodeURIComponent(x.sheet)}/edit" target="_blank" rel="noopener">원본 열기</a></li>`).join('')}</ul><p class="muted">읽기 실패는 서버 실행 계정의 공유 권한·파일 주소를 확인해 주세요. 메디힌트는 기존 수동 이관 시트이며, 포털의 새 정보가 자동으로 들어오는 연결은 아직 없어요.</p></details>
      <div class="tc-workspace"><div class="tc-calbox"></div><section class="tc-scheduled"><div class="tr-tabs" role="group" aria-label="기간">${[['soon','다가오는'],['past','지난'],['all','전체']].map(([k,l])=>`<button type="button" data-when="${k}" aria-pressed="${when===k}">${l} <small>${cnt(k)}</small></button>`).join('')}</div>
      <ul class="tc-list">${rows.map(card).join('') || '<li class="muted tc-empty">잡힌 방문 일정이 없어요</li>'}</ul></section></div>`, paintEv);
    body.querySelector('.tc-pending-more')?.addEventListener('click',()=>{S.pendingAll=!S.pendingAll;paintEv();});
    body.querySelectorAll('[data-pending]').forEach(b=>b.onclick=()=>window.TrialEditor(pending[+b.dataset.pending],paintEv));
    body.querySelectorAll('[data-recent]').forEach(b=>b.onclick=()=>window.TrialEditor(recent[+b.dataset.recent],paintEv));
    body.querySelectorAll('[data-when]').forEach(b => b.onclick = () => { S.when = b.dataset.when; paintEv(); });
    paintCal(body.querySelector('.tc-calbox'), found);
    const rf = body.querySelector('.tc-refresh'); rf.onclick = () => { rf.disabled = true; TE.load(true).then(paintEv).catch(e => toast(e.message)).finally(() => { rf.disabled = false; }); };
    body.querySelectorAll('[data-i]').forEach(b => b.onclick = () => window.TrialEditor(rows[+b.dataset.i], paintEv));
  }
  function card(e, i) {
    const [, m, d] = e.date.split('-'), tone = STATUS_TONE(e.status), wd = '일월화수목금토'[new Date(e.date + 'T00:00:00').getDay()];
    return `<li><button type="button" class="tc-card${e.date === today() ? ' today' : ''}" data-i="${i}" style="--pc:${agColor(e.agency)}">
      <span class="tc-date"><small>${+m}월</small><b>${+d}</b><small>${wd}</small></span>
      <span class="tc-main"><b class="tc-name">${esc(e.name)}</b><span class="tc-meta">${esc([e.time || e.rawTime, e.kind, e.proc].filter(Boolean).join(' · ')) || '&nbsp;'}</span>${e.sns ? `<span class="tc-sns">${esc(e.sns)}</span>` : ''}</span>
      <span class="tc-side">${S.agency ? '' : `<em class="tc-ag"><i class="lv-dot"></i>${esc(e.agency)}</em>`}${e.status ? `<em class="tc-st ${tone}">${esc(e.status)}</em>` : ''}</span></button></li>`;
  }
  const isoD = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  const monday = iso => { const x = new Date(iso + 'T00:00:00'); x.setDate(x.getDate() - x.getDay()); return isoD(x); }; // 일요일부터
  const addD = (iso, n) => { const x = new Date(iso + 'T00:00:00'); x.setDate(x.getDate() + n); return isoD(x); };
  function paintCal(box, list) {
    const t = today(), mode = S.calMode || (S.calMode = mem('calMode') || 'month'), week = mode === 'week';
    const anchor = S.anchor || t, month = anchor.slice(0, 7), ws = monday(anchor), by = {};
    list.forEach((e, i) => (by[e.date] ||= []).push(i)); Object.values(by).forEach(a => a.sort((x, y) => (list[x].time || '').localeCompare(list[y].time || '')));
    const label = week ? `${+ws.slice(5, 7)}/${+ws.slice(8)} ~ ${+addD(ws, 6).slice(5, 7)}/${+addD(ws, 6).slice(8)}` : '';
    const tabs = `<span class="tr-tabs tc-mode" role="group" aria-label="캘린더 보기">${[['month', '월간'], ['week', '주간']].map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="${mode === k}">${l}</button>`).join('')}</span>`;
    const items = d => (by[d] || []).map(i => { const e = list[i]; return { id: i, text: e.name, time: e.time || e.rawTime, color: agColor(e.agency), title: [e.time, e.name, e.proc, e.agency, e.status].filter(Boolean).join(' · ') }; });
    box.innerHTML = CalKit.head({ month: week ? ws.slice(0, 7) : month, sub: '체험단 방문', label, extra: tabs })
      + (week && CalKit.narrow() ? CalKit.strip({ start: ws, dots: d => (by[d] || []).map(i => agColor(list[i].agency)) }) + CalKit.agenda({ start: ws, items: d => items(d).map(it => ({ ...it, time: it.time || '', sub: list[it.id].proc || '' })) })
        : CalKit.grid(week ? { start: ws, weeks: 1, items, max: 12, label: `${label} 체험단 방문` } : { month, items, label: `${+month.slice(5)}월 체험단 방문` }));
    CalKit.bind(box, { onNav: v => { S.anchor = !v ? '' : week ? addD(anchor, 7 * v) : CalKit.navMonth(month, v) + '-01'; paintEv(); }, onItem: id => window.TrialEditor(list[+id], paintEv) });
    const st = box.querySelector('.ck-strip'); if (st) CalKit.bindStrip(st, { onPick: d => box.querySelector(`.ck-agd[data-ck-date="${d}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), onSwipe: v => { S.anchor = addD(anchor, 7 * v); paintEv(); } });
    box.querySelectorAll('[data-mode]').forEach(b => b.onclick = e => { e.stopPropagation(); S.calMode = b.dataset.mode; mem('calMode', S.calMode); paintEv(); });
  }

  // 방문 일정 편집: 오른쪽 슬라이드 창. 바꾼 칸만 원래 시트의 그 칸에 저장(시트 형식 유지) → 공용 캘린더·체험단 모두 반영
  const FIELDS = [['date', '방문일', 'date'], ['time', '시간', 'time'], ['name', '이름', 'text'], ['proc', '시술', 'text'], ['status', '상태', 'text'], ['kind', '구분', 'text'], ['contact', '연락처', 'text'], ['sns', 'SNS', 'text'], ['memo', '비고', 'text']];
  const fmtDate = (iso, raw) => { const [y, m, d] = iso.split('-'); raw = String(raw || '');
    if (/^20\d\d\s*\.\s*\d/.test(raw)) return `${y}. ${+m}. ${+d}`; if (/^20\d\d-/.test(raw)) return iso; if (/^20\d\d\//.test(raw)) return `${y}/${m}/${d}`;
    if (/^\d{1,2}\s*\/\s*\d/.test(raw)) return `${+m}/${+d}`; if (/^\d{1,2}\s*\.\s*\d/.test(raw)) return `${+m}.${+d}`; if (/월/.test(raw)) return `${+m}월 ${+d}일`; return `${y}. ${+m}. ${+d}`; };
  const fmtTime = (v, raw) => /^\s*\d{3,4}\s*$/.test(String(raw || '')) ? v.replace(':', '') : v;
  window.TrialEditor = (ev, onSaved, anchor) => {
    document.querySelector('.slide-panel')?.remove(); document.querySelector('.tr-pop')?.remove();
    const has = FIELDS.filter(([k]) => ev.cols && ev.cols[k]);
    if (anchor) return trialPop(ev, onSaved, anchor, has);
    const wrap = document.createElement('div'); wrap.className = 'slide-panel'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', '체험단 방문 수정');
    wrap.innerHTML = `<div class="sp-dim"></div><aside class="sp-sheet"><header class="sp-head"><h2>${esc(ev.name)}</h2><button type="button" class="sp-x" aria-label="닫기">✕</button></header>
      <p class="tc-src" style="--pc:${agColor(ev.agency)}"><i class="lv-dot"></i>${esc(ev.agency)} · ${esc(ev.tab)} · ${ev.r}행</p>
      <form class="sp-form">${has.map(([k, l, ty]) => `<label class="sp-field">${l}<input name="${k}" type="${ty}" value="${esc(ev[k] || (k === 'time' ? '' : ''))}"${k === 'date' ? ' required' : ''}></label>`).join('')}
      <button class="primary">저장</button></form><p class="muted sp-note">원래 구글 시트의 같은 칸에 저장돼요. 마케팅 공용 캘린더에도 바로 반영돼요.</p></aside>`;
    document.body.append(wrap); requestAnimationFrame(() => wrap.classList.add('open'));
    const close = () => { wrap.classList.remove('open'); setTimeout(() => wrap.remove(), 280); };
    wrap.querySelector('.sp-dim').onclick = wrap.querySelector('.sp-x').onclick = close; wrap.onkeydown = e => { if (e.key === 'Escape') close(); };
    const f = wrap.querySelector('form'); f.querySelector('input')?.focus();
    f.onsubmit = e => { e.preventDefault(); saveTrial(ev, has, f, f.querySelector('.primary'), close, onSaved); };
  };
  // 시트 칸에 바로 저장(바뀐 칸만). 날짜·시간은 원래 시트 표기 형식 유지
  async function saveTrial(ev, has, f, btn, close, onSaved) {
    const ch = has.map(([k]) => [k, f[k].value.trim()]).filter(([k, v]) => v !== (ev[k] || ''));
    if (!ch.length) return close();
    const cells = ch.map(([k, v]) => ({ r: ev.r, c: ev.cols[k], v: k === 'date' ? fmtDate(v, ev.rawDate) : k === 'time' && v ? fmtTime(v, ev.rawTime) : v }));
    btn.disabled = true; btn.textContent = '저장 중…';
    try { await call({ op: 'cell', id: ev.sheet, tab: ev.tab, cells }); ch.forEach(([k, v]) => { ev[k] = v; }); cells.forEach((c, i) => { if (ch[i][0] === 'date') ev.rawDate = c.v; if (ch[i][0] === 'time') ev.rawTime = c.v; });
      TE.dirty(); toast('시트에 저장했어요'); close(); TE.load(true).then(()=>onSaved?.()).catch(()=>{toast('저장은 완료됐지만 다시 읽지 못했어요. 새로고침해 주세요.');onSaved?.();}); }
    catch (err) { toast(err.message); btn.disabled = false; btn.textContent = '저장'; }
  }
  // 마케팅 공용 캘린더: 일반 일정과 같은 팝오버 편집창(이름 → 방문일·시간 → 나머지 칸 → 취소/저장)
  function trialPop(ev, onSaved, anchor, has) {
    const get = k => has.find(x => x[0] === k), rest = has.filter(([k]) => !['name', 'date', 'time'].includes(k));
    const p = document.createElement('form'); p.className = 'popover tr-pop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', '체험단 방문 수정');
    p.innerHTML = `${get('name') ? `<input name="name" value="${esc(ev.name || '')}" placeholder="이름" aria-label="이름">` : `<b class="tp-name">${esc(ev.name)}</b>`}
      <p class="tc-src" style="--pc:${agColor(ev.agency)}"><i class="lv-dot"></i>체험단 · ${esc(ev.agency)} · ${esc(ev.tab)} ${ev.r}행</p>
      ${get('date') || get('time') ? `<div class="be-times tp-dt">${get('date') ? `<input name="date" type="date" value="${esc(ev.date || '')}" required aria-label="방문일">` : ''}${get('time') ? `<input name="time" type="time" value="${esc(ev.time || '')}" aria-label="시간">` : ''}</div>` : ''}
      ${rest.map(([k, l]) => `<label class="be-repeat tp-f">${l}<input name="${k}" value="${esc(ev[k] || '')}"></label>`).join('')}
      <small class="muted">저장하면 원래 구글 시트의 같은 칸에 바로 기록돼요</small>
      <div class="be-actions"><button type="button" class="tp-cancel">취소</button><button class="primary">저장</button></div>`;
    document.body.append(p);
    const a = anchor.getBoundingClientRect(), w = Math.min(340, innerWidth - 16);
    p.style.left = Math.max(8, Math.min(innerWidth - w - 8, a.left - w - 10 < 8 ? a.right + 10 : a.left - w - 10)) + 'px';
    p.style.top = Math.max(8, Math.min(innerHeight - p.offsetHeight - 8, a.top)) + 'px';
    const close = () => { p.remove(); removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc_, true); };
    const out = e => { if (!p.contains(e.target) && !anchor.contains(e.target)) close(); }, esc_ = e => { if (e.key === 'Escape') close(); };
    addEventListener('pointerdown', out, true); addEventListener('keydown', esc_, true);
    p.querySelector('.tp-cancel').onclick = close; p.querySelector('input')?.focus();
    p.onsubmit = e => { e.preventDefault(); saveTrial(ev, has, p, p.querySelector('.primary'), close, onSaved); };
  }

  window.TrialHub = {
    reload() { return this.open(); },
    async open() {
      host = document.getElementById('trialHub'); frame(); show();
      try { const j = await call({ op: 'list' }); S.sheets = j.sheets || []; S.admin = !!j.admin; mem('sheets', S.sheets); frame(true); show(); } catch (e) { toast(e.message); }
    }
  };
})();
