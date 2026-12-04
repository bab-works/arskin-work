// 체험단: 대행사별 페이지 → 시트 → 탭. 칸을 눌러 바로 고치면 구글 시트에 즉시 저장
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => window.toast?.(m);
  const call = async body => { const j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ code: localStorage.accessCode || '', action: 'trial', ...body }) })).json(); if (j.error) throw new Error(j.error); return j; };
  const mem = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('trial:' + k) || 'null'); localStorage.setItem('trial:' + k, JSON.stringify(v)); } catch { return null; } };
  const S = { sheets: mem('sheets') || [], admin: false, agency: mem('agency') || '', id: '', tab: {}, data: null, q: '', seq: 0 };
  let host;

  // 머리글 = 위쪽 8줄 중 채워진 칸이 가장 많은 줄 (대행사마다 양식이 달라서)
  const headerIdx = rows => { let best = 0, n = -1; rows.slice(0, 8).forEach((r, i) => { const c = r.filter(String).length; if (c > n) { n = c; best = i; } }); return best; };
  console.assert(headerIdx([['', '내일'], ['No', '이름', '시술'], ['1', '김', '온다']]) === 1, 'headerIdx');

  const agencies = () => [...new Set(S.sheets.map(s => s.agency))];
  const mine = () => S.sheets.filter(s => s.agency === S.agency);

  function frame() {
    const ags = agencies(); if (!ags.includes(S.agency)) S.agency = ags[0] || '';
    const list = mine(); if (!list.some(s => s.id === S.id)) S.id = list[0]?.id || '';
    host.innerHTML = `<header class="lv-head"><div><h1>체험단</h1><p>대행사를 고르고, 칸을 눌러 바로 고치세요. 구글 시트에 즉시 저장돼요.</p></div>${S.admin ? '<button type="button" class="tr-add-btn" aria-expanded="false">시트 추가</button>' : ''}</header>
      ${S.admin ? `<form class="tr-add lv-form" hidden><input name="agency" placeholder="대행사 이름 (예: 메디힌트)" required maxlength="30" aria-label="대행사 이름"><input name="url" placeholder="구글 시트 주소" required aria-label="구글 시트 주소"><button class="primary">추가</button></form>` : ''}
      <div class="sc-who tr-agencies" role="tablist" aria-label="대행사">${ags.map(a => `<button type="button" role="tab" data-ag="${esc(a)}" aria-selected="${a === S.agency}" aria-pressed="${a === S.agency}">${esc(a)} <small>${S.sheets.filter(s => s.agency === a).length}</small></button>`).join('') || '<p class="muted">등록된 체험단 시트가 없어요</p>'}</div>
      ${list.length > 1 ? `<div class="tr-sheets" role="group" aria-label="시트">${list.map(s => `<button type="button" data-id="${esc(s.id)}" aria-pressed="${s.id === S.id}">${esc(s.title)}</button>`).join('')}</div>` : ''}
      <section class="lv-panel tr-panel"><div class="tr-body"><p class="muted">불러오는 중…</p></div></section>`;
    host.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => { S.agency = b.dataset.ag; mem('agency', S.agency); S.id = ''; S.q = ''; frame(); load(); });
    host.querySelectorAll('.tr-sheets [data-id]').forEach(b => b.onclick = () => { S.id = b.dataset.id; S.q = ''; frame(); load(); });
    const add = host.querySelector('.tr-add'), ab = host.querySelector('.tr-add-btn');
    if (ab) ab.onclick = () => { add.hidden = !add.hidden; ab.setAttribute('aria-expanded', !add.hidden); if (!add.hidden) add.agency.focus(); };
    if (add) add.onsubmit = async e => { e.preventDefault(); const f = e.target, btn = f.querySelector('button'); btn.disabled = true;
      try { const j = await call({ op: 'sheetAdd', agency: f.agency.value, url: f.url.value }); S.sheets = j.sheets; mem('sheets', S.sheets); S.agency = f.agency.value.trim(); S.id = ''; toast('시트를 추가했어요'); frame(); load(); } catch (err) { toast(err.message); btn.disabled = false; } };
  }

  async function load(tab) {
    if (!S.id) return; const key = S.id + '|' + (tab ?? S.tab[S.id] ?? ''), my = ++S.seq;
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
    body.innerHTML = `<div class="tr-tools">${d.tabs.length > 1 ? `<div class="tr-tabs" role="tablist" aria-label="탭">${d.tabs.map(t => `<button type="button" role="tab" data-tab="${esc(t)}" aria-selected="${t === d.tab}">${esc(t)}</button>`).join('')}</div>` : ''}
        <input type="search" class="tr-q" placeholder="이름·시술·날짜 검색" value="${esc(S.q)}" aria-label="검색"><span class="muted tr-count">${items.length}건</span>
        <a class="tr-open" href="${esc(d.url)}" target="_blank" rel="noopener">구글 시트</a>${S.admin && cur ? '<button type="button" class="tr-del">목록에서 빼기</button>' : ''}</div>
      <div class="tr-wrap"><table class="tr-table"><thead><tr>${Array.from({ length: cols }, (_, c) => `<th scope="col">${esc((head[c] || '').replace(/\n/g, ' '))}</th>`).join('')}</tr></thead>
      <tbody>${[...items, ...(q ? [] : [blank])].map(({ r, i, blank }) => `<tr${blank ? ' class="tr-new"' : ''}>${Array.from({ length: cols }, (_, c) => `<td data-r="${i + 1}" data-c="${c + 1}" tabindex="0"${blank && c === 0 ? ' data-ph="+ 새 줄"' : ''}>${esc(r[c] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.q = ''; load(b.dataset.tab); });
    const qi = body.querySelector('.tr-q'); qi.oninput = () => { S.q = qi.value; const pos = qi.selectionStart; table(); const n = host.querySelector('.tr-q'); n.focus(); n.setSelectionRange(pos, pos); };
    const del = body.querySelector('.tr-del'); if (del) del.onclick = () => window.ask?.(`${cur.agency} · ${cur.title}`, { title: '체험단 목록에서 뺄까요?', ok: '빼기', danger: true }).then(async ok => { if (!ok) return; try { S.sheets = (await call({ op: 'sheetRemove', id: S.id })).sheets; mem('sheets', S.sheets); frame(); load(); } catch (e) { toast(e.message); } });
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
        if (td.closest('.tr-new')) table(); }
      catch (e) { td.textContent = before; toast(e.message); }
      td.classList.remove('saving');
    };
    td.onblur = () => done(true);
    td.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); td.blur(); } else if (e.key === 'Escape') { e.preventDefault(); done(false); } };
  }

  window.TrialHub = {
    async open() {
      host = document.getElementById('trialHub'); frame(); load();
      try { const j = await call({ op: 'list' }); S.sheets = j.sheets || []; S.admin = !!j.admin; mem('sheets', S.sheets); frame(); load(); } catch (e) { toast(e.message); }
    }
  };
})();
