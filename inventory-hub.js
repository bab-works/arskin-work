// 재고 원본은 Apps Script에서만 읽고 쓴다. 브라우저에는 인증정보·재고 데이터를 캐시하지 않는다.
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { data: null, tab: '', q: '', busy: false, error: '' };
  const call = async body => {
    const r = await fetch(window.CONFIG.API_URL, { method: 'POST', signal: AbortSignal.timeout(30000), body: JSON.stringify({ ...body, action: 'inventory', code: localStorage.accessCode || '' }) });
    if (!r.ok) throw new Error('서버 연결을 확인해 주세요');
    const j = await r.json(); if (j.error) throw new Error(j.error); return j;
  };
  const host = () => document.getElementById('inventoryHub');
  async function load() {
    if (S.busy) return;
    S.busy = true; S.error = ''; paint();
    try { S.data = await call({ op: 'read', tab: S.tab }); S.tab = S.data.tab; }
    catch (e) { S.data = null; S.error = e.message; }
    finally { S.busy = false; paint(); }
  }
  function paint() {
    const box = host(); if (!box) return;
    const d = S.data;
    box.innerHTML = `<header class="lv-head"><div><h1>간호·피부 재고조사표</h1><p>${d ? esc(d.period) + ' · ' + (d.canEdit ? '입고·출고를 수정하고 저장해 주세요' : '조회 전용') : '월별 재고 · 입고 · 출고'}</p></div><button type="button" class="inv-reload" ${S.busy ? 'disabled' : ''}>새로고침</button></header>
      <p class="inv-status" role="status">${esc(S.error)}</p>
      ${S.busy ? window.SKEL(5) : d ? `<div class="inv-tools"><label>분류 <select class="inv-tab" aria-label="재고 분류">${d.tabs.map(t => `<option ${t === d.tab ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label><input class="inv-search" type="search" placeholder="품목 검색" aria-label="재고 품목 검색" value="${esc(S.q)}"></div>
        ${d.warning ? `<p class="inv-warning">${esc(d.warning)}</p>` : ''}
        <div class="lv-panel inv-scroll"><table class="inv-table"><caption class="sr-only">${esc(d.tab)} 재고조사표</caption><thead><tr>${['품목', '규격·단위', '전월 재고', '입고', '출고', '현재고', ''].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r => row(r, d)).join('') || '<tr><td colspan="7">등록된 품목이 없습니다</td></tr>'}</tbody></table></div>` : ''}`;
    box.querySelector('.inv-reload').onclick = load;
    if (!d || S.busy) return;
    box.querySelector('.inv-tab').onchange = e => { S.tab = e.target.value; load(); };
    const q = box.querySelector('.inv-search');
    q.oninput = () => { S.q = q.value; filter(); };
    box.querySelectorAll('.inv-save').forEach(b => b.onclick = () => save(b));
    filter();
  }
  function row(r, d) {
    const cell = (v, field, i) => d.canEdit && r.editable[i] ? `<input type="number" min="0" step="any" inputmode="decimal" data-field="${field}" aria-label="${esc(r.values[0])} ${field === 'incoming' ? '입고' : '출고'}" value="${esc(r.quantities[i])}">` : `<span${r.formulas[i + 3] ? ' title="원본 수식으로 계산되는 값"' : ''}>${esc(v)}</span>`;
    return `<tr data-row="${r.row}"><th scope="row">${esc(r.values[0])}</th><td>${esc(r.values[1])}</td><td>${esc(r.values[2])}</td><td>${cell(r.values[3], 'incoming', 0)}</td><td>${cell(r.values[4], 'outgoing', 1)}</td><td>${esc(r.values[5])}</td><td>${d.canEdit && r.editable.some(Boolean) ? '<button type="button" class="inv-save">저장</button>' : ''}<span class="inv-row-status" role="status"></span></td></tr>`;
  }
  function filter() {
    const q = S.q.trim().toLocaleLowerCase();
    host().querySelectorAll('[data-row]').forEach(tr => { const r = S.data.rows.find(r => r.row === +tr.dataset.row); tr.hidden = !r.values.slice(0, 2).join(' ').toLocaleLowerCase().includes(q); });
  }
  async function save(button) {
    if (S.busy) return;
    const tr = button.closest('tr'), r = S.data.rows.find(r => r.row === +tr.dataset.row), changes = {};
    const status = tr.querySelector('.inv-row-status');
    for (const input of tr.querySelectorAll('input')) {
      if (!input.checkValidity()) { input.reportValidity(); return; }
      const v = input.value === '' ? '' : Number(input.value);
      if (String(v) !== String(r.quantities[input.dataset.field === 'incoming' ? 0 : 1])) changes[input.dataset.field] = v;
    }
    if (!Object.keys(changes).length) { status.textContent = '변경 없음'; return; }
    S.busy = true;
    host().querySelectorAll('input,select,button').forEach(el => el.disabled = true);
    status.textContent = '저장 중…';
    try {
      const d = await call({ op: 'save', fileId: S.data.fileId, period: S.data.period, tab: S.data.tab, row: r.row, version: r.version, changes });
      S.data = d; S.error = ''; window.toast?.('재고를 저장했습니다');
    } catch (e) {
      S.error = e.message; status.textContent = e.message;
      // 연결 오류에도 사용자가 입력한 값은 남겨 둔다. 충돌은 새로고침 후 다시 확인한다.
      return;
    } finally {
      S.busy = false;
      host().querySelectorAll('input,select,button').forEach(el => el.disabled = false);
    }
    paint();
  }
  window.InventoryHub = { open: load };
})();
