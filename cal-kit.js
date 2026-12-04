// 공통 캘린더 모듈: 모든 캘린더(연월차·원내 공지·체험단·콘텐츠·마케팅 공용)가 같은 모양으로 그린다.
// 각 화면은 날짜별 항목(items)·기간 막대(spans)만 넘기고, 클릭은 CalKit.bind 로 받는다. 스타일은 styles.css 의 .ck-*
(function () {
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const shift = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const sun = s => shift(s, -new Date(s + 'T00:00:00').getDay());
  const diff = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => iso(new Date(Date.now() + (540 + new Date().getTimezoneOffset()) * 6e4)); // KST
  const holName = h => h && typeof h === 'object' ? h.name || '' : h || '';

  // 머리: 연도(작게) + 큰 월 제목 + 오늘·이전·다음. label 을 주면 월 대신 그 글자(주간 등)
  function head({ month, sub = '', label = '', extra = '' }) {
    const [y, m] = month.split('-').map(Number);
    return `<div class="ck-top"><div class="ck-title"><small>${y}년${sub ? ' · ' + esc(sub) : ''}</small><h2>${label ? esc(label) : m + '월'}</h2></div>
      <div class="ck-nav">${extra}<button type="button" class="ck-today" data-ck-nav="0">오늘</button><button type="button" data-ck-nav="-1" aria-label="이전">‹</button><button type="button" data-ck-nav="1" aria-label="다음">›</button></div></div>`;
  }
  // 항목 한 줄: ● 글자 (반차 등은 half = 반쪽 점)
  const item = it => `<button type="button" class="ck-it${it.half ? ' half' : ''}${it.done ? ' done' : ''}${it.cls ? ' ' + it.cls : ''}" ${it.id != null ? `data-ck-id="${esc(it.id)}"` : ''} style="--c:${esc(it.color || '#8e8e93')}" title="${esc(it.title || it.text)}"><i></i><span>${it.time ? `<small>${esc(it.time)}</small>` : ''}${esc(it.text)}${it.sub ? ` <small class="ck-sub">${esc(it.sub)}</small>` : ''}</span></button>`;

  // 달력 본문. month(YYYY-MM) 또는 start+weeks(주간). items(d) → [{id,text,color,time,half,done,cls,title}], spans → [{id,from,to,text,color,fg}]
  function grid({ month, start, weeks, sel = '', holidays = {}, items = () => [], spans = [], max = 4, label = '' }) {
    const t = today();
    if (!start) { const last = iso(new Date(+month.slice(0, 4), +month.slice(5, 7), 0)); start = sun(month + '-01'); weeks = Math.ceil((diff(start, last) + 1) / 7); }
    let rows = '';
    for (let w = 0; w < weeks; w++) {
      const ws = shift(start, w * 7), we = shift(ws, 6), lanes = [];
      const bars = spans.filter(s => s.from <= we && (s.to || s.from) >= ws).sort((a, b) => a.from.localeCompare(b.from) || (b.to || '').localeCompare(a.to || '')).map(s => {
        const a = Math.max(0, diff(ws, s.from)), b = Math.min(6, diff(ws, s.to || s.from));
        let l = 0; while ((lanes[l] || []).some(([x, y]) => a <= y && b >= x)) l++; (lanes[l] ||= []).push([a, b]);
        return `<button type="button" class="ck-bar${s.from < ws ? ' cl' : ''}${(s.to || s.from) > we ? ' cr' : ''}" data-ck-bar="${esc(s.id)}" style="grid-column:${a + 1}/${b + 2};grid-row:${l + 2};--c:${esc(s.color)};--f:${esc(s.fg || s.color)}" title="${esc(s.text)}">${a === 0 || s.from >= ws ? esc(s.text) : ''}</button>`;
      }).join('');
      const L = lanes.length, span = L + 2;
      let cells = '';
      for (let i = 0; i < 7; i++) {
        const d = shift(ws, i), out = month && d.slice(0, 7) !== month, hol = holName(holidays[d]), list = items(d) || [];
        cells += `<div class="ck-day${d === t ? ' today' : ''}${d === sel ? ' sel' : ''}${out ? ' out' : ''}${hol ? ' hol' : ''}${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}" data-ck-date="${d}" role="gridcell" aria-label="${+d.slice(5, 7)}월 ${+d.slice(8)}일 ${WD[i]}요일${hol ? ' ' + esc(hol) : ''}${list.length ? `, ${list.length}건` : ''}" style="grid-column:${i + 1};grid-row:1/span ${span}"><span class="ck-dn"><b>${+d.slice(8) === 1 && out ? +d.slice(5, 7) + '/' : ''}${+d.slice(8)}</b>${hol ? `<em>${esc(hol)}</em>` : ''}</span></div>`
          + `<div class="ck-its" style="grid-column:${i + 1};grid-row:${L + 2}" data-ck-date="${d}">${hol ? `<span class="ck-holit">${esc(hol)}</span>` : ''}${list.slice(0, max).map(item).join('')}${list.length > max ? `<button type="button" class="ck-more" data-ck-more="${d}">+${list.length - max}개</button>` : ''}</div>`;
      }
      rows += `<div class="ck-week" style="grid-template-rows:var(--ck-dh)${' var(--ck-bh)'.repeat(L)} 1fr">${cells}${bars}</div>`;
    }
    return `<div class="ck" role="grid" aria-label="${esc(label)}"><div class="ck-wds" aria-hidden="true">${WD.map((w, i) => `<span class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</span>`).join('')}</div>${rows}</div>`;
  }
  // 클릭 연결: onNav(-1|0|1), onDay(date), onItem(id, el), onBar(id), onMore(date). 반환값 true 면 처리 끝
  function bind(host, h) {
    host.onclick = e => {
      const n = e.target.closest('[data-ck-nav]'); if (n) return h.onNav?.(+n.dataset.ckNav);
      const b = e.target.closest('[data-ck-bar]'); if (b) return h.onBar?.(b.dataset.ckBar, b);
      const it = e.target.closest('[data-ck-id]'); if (it && h.onItem) return h.onItem(it.dataset.ckId, it);
      const m = e.target.closest('[data-ck-more]'); if (m) return (h.onMore || h.onDay)?.(m.dataset.ckMore, m);
      const d = e.target.closest('[data-ck-date]'); if (d && h.onDay) return h.onDay(d.dataset.ckDate, d);
    };
  }
  // 선택 표시만 바꾸기(다시 그리지 않음)
  function select(host, d) { host.querySelectorAll('.ck-day.sel').forEach(x => x.classList.remove('sel')); host.querySelector(`.ck-day[data-ck-date="${d}"]`)?.classList.add('sel'); }
  const navMonth = (month, n) => n ? iso(new Date(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1)).slice(0, 7) : today().slice(0, 7);
  window.CalKit = { head, grid, bind, select, navMonth, today, shift, sun, WD };
})();
