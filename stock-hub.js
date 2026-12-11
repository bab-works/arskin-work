// 간호·피부 재고 · 부족 알림: 이번 달 재고조사표를 읽어 현재고와 부족 기준을 비교. 기준 수정은 간호 팀장·관리자(개별·선택·일괄)
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => window.toast?.(m);
  const call = async body => { const j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ code: localStorage.accessCode || '', action: 'stock', ...body }) })).json(); if (j.error) throw new Error(j.error); return j; };
  const keep = d => { try { localStorage['c:stock'] = JSON.stringify(d); } catch {} }; // 지난번 재고를 먼저 보여 주고 뒤에서 새로 받는다(계정이 바뀌면 profile.js 가 비움)
  const S = { d: (() => { try { return JSON.parse(localStorage['c:stock'] || 'null'); } catch { return null; } })(), tab: 'short', q: '', sel: new Set(), at: 0, busy: false, err: '', day: '', cat: '', bulkOpen: false, settingsOpen: false };
  const todayK = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  const monthRange = d => { const m = String(d?.month || '').match(/(20\d\d)\D+(\d{1,2})/); if (!m) return null; const y = +m[1], mo = +m[2], last = new Date(y, mo, 0).getDate(), p = n => String(n).padStart(2, '0'); return [`${y}-${p(mo)}-01`, `${y}-${p(mo)}-${p(last)}`]; };
  const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
  let host;
  const minOf = x => (S.d?.mins || {})[x.key];
  const stateOf = x => x.stock == null ? '' : x.stock <= 0 ? 'out' : (typeof minOf(x) === 'number' && x.stock <= minOf(x)) ? 'low' : 'ok';
  const shortList = () => (S.d?.items || []).filter(x => ['out', 'low'].includes(stateOf(x)));
  const TABS = [['short', '부족 알림', x => stateOf(x) !== 'ok' && stateOf(x) !== ''], ['all', '전체', () => true], ['간호', '간호', x => x.team === '간호'], ['피부', '피부', x => x.team === '피부'], ['none', '기준 없음', x => typeof minOf(x) !== 'number']];

  function badge() { const n = S.d ? shortList().length : 0; document.querySelectorAll('.stock-badge').forEach(b => { b.textContent = n; b.classList.toggle('hidden', !n); b.setAttribute('aria-label', `재고 부족 ${n}개`); }); }
  async function load(fresh) {
    if (S.busy) return; S.busy = true;
    try { S.d = await call({ op: 'list', fresh: !!fresh }); keep(S.d); S.at = Date.now(); S.err = ''; badge(); window.dispatchEvent(new Event('stockchange')); }
    catch (e) { S.err = e.message; if (S.d) toast(e.message); }
    S.busy = false; paint();
  }
  async function save(body, msg) {
    try { S.d = await call(body); keep(S.d); badge(); window.dispatchEvent(new Event('stockchange')); toast(msg); paint(); } catch (e) { toast(e.message); paint(); }
  }

  function paint(bodyOnly) {
    if (!host || host.closest('.hidden')) return; const d = S.d;
    if (!d) { host.innerHTML = `<header class="lv-head"><div><h1>간호·피부 재고</h1></div></header>${S.err ? `<p class="muted">${esc(S.err)}</p>` : window.SKEL(6)}`; return; }
    const all = d.items, sh = shortList(), out = sh.filter(x => stateOf(x) === 'out').length, q = S.q.trim().toLowerCase();
    const t = TABS.find(x => x[0] === S.tab) || TABS[0], catOf = x => x.team + '|' + x.cat, inTab = all.filter(x => t[2](x)), rows = inTab.filter(x => (!S.cat || catOf(x) === S.cat) && (!q || (x.name + ' ' + x.cat).toLowerCase().includes(q)));
    const rg = monthRange(d); if (!S.day || (rg && (S.day < rg[0] || S.day > rg[1]))) S.day = rg ? (todayK() < rg[0] ? rg[0] : todayK() > rg[1] ? rg[1] : todayK()) : todayK();
    const ed = d.canEdit, setN = all.filter(x => typeof minOf(x) === 'number').length;
    [...S.sel].forEach(k => { if (!all.some(x => x.key === k)) S.sel.delete(k); });
    const cats = []; rows.forEach(x => { const g = x.team + ' · ' + x.cat; if (cats[cats.length - 1]?.g !== g) cats.push({ g, xs: [] }); cats[cats.length - 1].xs.push(x); });
    const cl = [...new Set(all.map(catOf))].map(k => [k, inTab.filter(x => catOf(x) === k).length]).filter(([k, n]) => n || k === S.cat);
    const html = `<header class="lv-head"><div><h1>간호·피부 재고</h1><p>${esc(d.month || '이번 달')} 재고 · 입고·출고 및 부족 현황</p></div>
        <span class="sk-acts"><a class="tc-refresh" href="${esc(d.url)}" target="_blank" rel="noopener">원본 시트 ↗</a><button type="button" class="tc-refresh sk-reload">새로고침</button></span></header>
      <section class="lv-panel"><dl class="cd-kpis sk-kpis"><div><dt>전체 품목</dt><dd>${all.length}</dd></div><div class="${sh.length ? 'sk-warn' : ''}"><dt>부족</dt><dd>${sh.length - out}</dd></div><div class="${out ? 'sk-bad' : ''}"><dt>품절</dt><dd>${out}</dd></div><div><dt>기준 설정</dt><dd>${setN}<small>/${all.length}</small></dd></div></dl>
        ${sh.length ? `<p class="cd-alert sk-alert" role="alert"><b>재고 부족 ${sh.length}개</b> · ${sh.slice(0, 6).map(x => esc(x.name)).join(', ')}${sh.length > 6 ? ` 외 ${sh.length - 6}개` : ''}</p>` : '<p class="sk-okline">지금 부족한 품목이 없어요</p>'}
        <details class="sk-settings"${S.settingsOpen ? ' open' : ''}><summary>부족 기준 담당자</summary><p class="sk-who muted">부족 기준 수정: ${d.lead ? `간호 팀장 <b>${esc(d.lead)}</b> · ` : ''}관리자${d.admin ? ` <label class="sk-lead">간호 팀장 지정 <select aria-label="간호 팀장 지정"><option value="">지정 안 함</option>${(d.cands || []).map(n => `<option${n === d.lead ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>` : ''}${ed ? '' : ' · 지금 계정은 기준을 볼 수만 있어요'}</p></details></section>
      <section class="lv-panel">
        <div class="sk-chips" role="group" aria-label="분류 필터"><button type="button" class="sk-chip" data-cat="" aria-pressed="${!S.cat}">전체 <b>${inTab.length}</b></button>${cl.map(([k, n]) => `<button type="button" class="sk-chip" data-cat="${esc(k)}" aria-pressed="${S.cat === k}"><i class="sk-dot ${k.startsWith('피부') ? 'sk' : 'ns'}" aria-hidden="true"></i>${esc(k.split('|')[1])} <b>${n}</b></button>`).join('')}</div>
        <div class="tr-tools"><div class="tr-tabs" role="tablist" aria-label="품목 보기">${TABS.map(([k, l, fn]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${l} <small>${all.filter(fn).length}</small></button>`).join('')}</div>
          <input type="search" class="tr-q" placeholder="품목 검색" value="${esc(S.q)}" aria-label="품목 검색">
          <label class="sk-day">${d.canLog ? '기록 날짜' : '날짜'} <input type="date" class="sk-day-in" value="${S.day}"${rg ? ` min="${rg[0]}" max="${rg[1]}"` : ''}></label></div>
        <p class="sk-lognote muted">${d.canLog ? '입력 후 다른 칸을 누르면 자동 저장됩니다.' : '간호·피부팀이 입력한 날짜별 입고·출고를 볼 수 있어요 (보기 전용)'}</p>
        <div class="sk-body">${ed ? `<details class="sk-bulk-settings"${S.bulkOpen ? ' open' : ''}><summary>${S.sel.size ? S.sel.size + '개 선택 · 부족 기준 수정' : '여러 품목의 부족 기준 수정'}</summary><div class="sk-bulk"><label class="sk-chk"><input type="checkbox" class="sk-all" ${rows.length && rows.every(x => S.sel.has(x.key)) ? 'checked' : ''} aria-label="보이는 품목 모두 선택"> 보이는 품목 모두</label><span class="muted">${S.sel.size ? `<b>${S.sel.size}개</b> 선택` : '체크해서 여러 품목 기준을 한 번에 바꿔요'}</span>
          <span class="sk-bulk-in"><input type="number" min="0" inputmode="numeric" class="sk-bulk-n" placeholder="기준 수량" aria-label="선택한 품목 기준 수량"><button type="button" class="primary sk-apply"${S.sel.size ? '' : ' disabled'}>선택 품목에 적용</button><button type="button" class="sk-clear"${S.sel.size ? '' : ' disabled'}>기준 지우기</button></span></div></details>` : ''}
        <div class="sk-table${ed ? ' ed' : ''} lg" role="table" aria-label="재고 목록"><div class="sk-row sk-th" role="row">${ed ? '<span role="columnheader"></span>' : ''}<span role="columnheader">품목</span><span role="columnheader">${md(S.day)} 입고</span><span role="columnheader">${md(S.day)} 출고</span><span role="columnheader" class="sk-th-n">현재고</span><span role="columnheader" class="sk-th-m">부족 기준</span><span role="columnheader">상태</span></div>
        ${cats.map(c => `<div class="sk-cat" role="row"><span role="cell">${esc(c.g)}</span></div>${c.xs.map(row).join('')}`).join('') || `<p class="muted sk-empty">${S.tab === 'short' ? '부족한 품목이 없어요' : '해당하는 품목이 없어요'}</p>`}</div></div></section>`;
    const restoreEditing = window.UiKit.keepEditing(host);
    if (bodyOnly && host.querySelector('.sk-body')) { const tmp = document.createElement('div'); tmp.innerHTML = html; host.querySelector('.sk-body').replaceWith(tmp.querySelector('.sk-body')); } else host.innerHTML = html; // 검색은 목록만 다시 그려 입력칸(한글 조합)을 건드리지 않는다
    wire(rows); restoreEditing();
  }
  function row(x) {
    const st = stateOf(x), mn = minOf(x), ed = S.d.canEdit;
    const tag = st === 'out' ? '<em class="tc-st off">품절</em>' : st === 'low' ? '<em class="tc-st wait">부족</em>' : st === 'ok' ? '<em class="tc-st ok">충분</em>' : '';
    return `<div class="sk-row${st === 'out' || st === 'low' ? ' sk-' + st : ''}" role="row" data-k="${esc(x.key)}">${ed ? `<label role="cell" class="sk-select"><input type="checkbox" class="sk-sel" ${S.sel.has(x.key) ? 'checked' : ''} aria-label="${esc(x.name)} 선택"></label>` : ''}
      <span role="cell" class="sk-name"><b>${esc(x.name)}</b><small>이달 입고 ${x.inQ || 0} · 출고 ${x.outQ || 0}</small></span>${S.d.canLog ? (lg => `<span role="cell" class="sk-in" data-label="입고"><input type="number" min="0" inputmode="numeric" class="sk-log" data-j="0" value="${esc(lg[0])}" placeholder="-" aria-label="${esc(x.name)} ${md(S.day)} 입고"></span><span role="cell" class="sk-out" data-label="출고"><input type="number" min="0" inputmode="numeric" class="sk-log" data-j="1" value="${esc(lg[1])}" placeholder="-" aria-label="${esc(x.name)} ${md(S.day)} 출고"></span>`)((x.log || {})[S.day] || ['', '']) : (lg => `<span role="cell" class="sk-n" data-label="입고">${esc(lg[0]) || '-'}</span><span role="cell" class="sk-n" data-label="출고">${esc(lg[1]) || '-'}</span>`)((x.log || {})[S.day] || ['', ''])}<span role="cell" class="sk-n sk-stock" data-label="현재고">${x.stock ?? '-'}</span>
      <span role="cell" class="sk-minc" data-label="부족 기준">${ed ? `<input type="number" min="0" inputmode="numeric" class="sk-min" value="${typeof mn === 'number' ? mn : ''}" placeholder="없음" aria-label="${esc(x.name)} 부족 기준">` : `<span class="sk-n">${typeof mn === 'number' ? mn : '<span class="muted">없음</span>'}</span>`}</span><span role="cell" class="sk-status">${tag}</span></div>`;
  }
  function wire(rows) {
    for (const [selector, key] of [['.sk-settings', 'settingsOpen'], ['.sk-bulk-settings', 'bulkOpen']]) { const details = host.querySelector(selector); if (details) details.ontoggle = () => { if (details.isConnected) S[key] = details.open; }; }
    host.querySelector('.sk-reload').onclick = () => load(true);
    host.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; paint(); });
    const qi = host.querySelector('.tr-q'); qi.oninput = () => { S.q = qi.value; paint(true); };
    host.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { S.cat = b.dataset.cat; paint(); });
    const lead = host.querySelector('.sk-lead select'); if (lead) lead.onchange = () => save({ op: 'lead', name: lead.value }, lead.value ? `${lead.value}님을 간호 팀장으로 지정했어요` : '간호 팀장 지정을 풀었어요');
    const di = host.querySelector('.sk-day-in'); if (di) di.onchange = () => { if (di.value) { S.day = di.value; paint(); } };
    host.querySelectorAll('.sk-log').forEach(i => { i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) i.blur(); }; i.onchange = () => {
      const k = i.closest('[data-k]').dataset.k, x = S.d.items.find(y => y.key === k), v = i.value.trim(), j = +i.dataset.j; if (v !== '' && !(+v >= 0)) return toast('0 이상의 숫자로 넣어 주세요');
      const was = (x.log || {})[S.day] || ['', '']; i.disabled = true;
      save({ op: 'log', key: k, date: S.day, [j ? 'outQ' : 'inQ']: v === '' ? '' : +v, was: [String(was[0]).replace(/,/g, ''), String(was[1]).replace(/,/g, '')] }, `${x.name} ${md(S.day)} ${j ? '출고' : '입고'} 저장했어요`); }; });
    if (!S.d.canEdit) return;
    host.querySelectorAll('.sk-min').forEach(i => { i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) i.blur(); }; i.onchange = () => { const k = i.closest('[data-k]').dataset.k, v = i.value.trim(); if (v !== '' && !(+v >= 0)) return toast('0 이상의 숫자로 넣어 주세요'); save({ op: 'min', mins: { [k]: v === '' ? null : +v } }, v === '' ? '기준을 지웠어요' : '기준을 저장했어요'); }; });
    host.querySelectorAll('.sk-sel').forEach(c => c.onchange = () => { const k = c.closest('[data-k]').dataset.k; c.checked ? S.sel.add(k) : S.sel.delete(k); paint(); });
    host.querySelector('.sk-all').onchange = e => { rows.forEach(x => e.target.checked ? S.sel.add(x.key) : S.sel.delete(x.key)); paint(); };
    const bulk = v => { const m = {}; S.sel.forEach(k => { m[k] = v; }); const n = S.sel.size; S.sel.clear(); save({ op: 'min', mins: m }, v === null ? `${n}개 품목 기준을 지웠어요` : `${n}개 품목 기준을 ${v}개로 바꿨어요`); };
    host.querySelector('.sk-apply').onclick = () => { const v = host.querySelector('.sk-bulk-n').value.trim(); if (v === '' || !(+v >= 0)) return toast('적용할 기준 수량을 넣어 주세요'); bulk(+v); };
    host.querySelector('.sk-clear').onclick = () => window.ask(`선택한 ${S.sel.size}개 품목의 부족 기준을 지워요. 품절이면 계속 알려요.`, { title: '기준을 지울까요?', ok: '지우기', danger: true }).then(ok => ok && bulk(null));
  }

  window.StockHub = {
    reload: () => load(true),
    open() { host = document.getElementById('stockHub'); paint(); if (!S.d || Date.now() - S.at > 6e4) load(); },
    refresh() { if (!S.d || Date.now() - S.at > 3e5) load(); }, // 홈·사이드바 배지용(서버 5분 캐시)
    short: () => S.d ? shortList() : null, data: () => S.d,
  };
})();
