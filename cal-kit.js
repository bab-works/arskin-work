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
        cells += `<div class="ck-day${d === t ? ' today' : ''}${d === sel ? ' sel' : ''}${out ? ' out' : ''}${hol ? ' hol' : ''}${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}" data-ck-date="${d}" role="group" aria-label="${+d.slice(5, 7)}월 ${+d.slice(8)}일 ${WD[i]}요일${hol ? ' ' + esc(hol) : ''}${list.length ? `, ${list.length}건` : ''}" style="grid-column:${i + 1};grid-row:1/span ${span}"><span class="ck-dn"><b>${+d.slice(8) === 1 && out ? +d.slice(5, 7) + '/' : ''}${+d.slice(8)}</b>${hol ? `<em>${esc(hol)}</em>` : ''}</span></div>`
          + `<div class="ck-its" style="grid-column:${i + 1};grid-row:${L + 2}" data-ck-date="${d}">${hol ? `<span class="ck-holit">${esc(hol)}</span>` : ''}${list.map((it, k) => item(k < max ? it : { ...it, cls: `${it.cls || ''} ck-x` })).join('')}${list.length > max ? `<button type="button" class="ck-more" data-ck-more="${d}" data-n="${list.length - max}" aria-expanded="false">+${list.length - max}개</button>` : ''}</div>`;
      }
      rows += `<div class="ck-week" style="grid-template-rows:var(--ck-dh)${' var(--ck-bh)'.repeat(L)} 1fr">${cells}${bars}</div>`;
    }
    return `<div class="ck" role="group" aria-label="${esc(label)}"><div class="ck-wds" aria-hidden="true">${WD.map((w, i) => `<span class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</span>`).join('')}</div>${rows}</div>`;
  }
  // 「+N개」: 그 칸을 아래로 늘려 나머지를 보여 주고 「접기」. 펼친 날은 host 에 기억해 다시 그려도 유지
  function expand(host, d, on) {
    host.querySelectorAll(`.ck-its[data-ck-date="${d}"]`).forEach(box => {
      const b = box.querySelector('.ck-more'); if (!b) return;
      box.classList.toggle('ck-open', on); b.textContent = on ? '접기' : `+${b.dataset.n}개`; b.setAttribute('aria-expanded', on);
    });
  }
  // 클릭 연결: onNav(-1|0|1), onDay(date), onItem(id, el), onBar(id), onMore(date). 반환값 true 면 처리 끝
  // onMore·onDay 가 없으면 「+N개」는 그 칸을 펼친다
  function bind(host, h) {
    const opened = host.ckOpen ||= new Set(); opened.forEach(d => expand(host, d, true));
    if (h.onDay) host.querySelectorAll('.ck-day').forEach(day => {
      if (day.tagName === 'BUTTON') return;
      const button = document.createElement('button'); button.type = 'button';
      for (const attr of day.attributes) if (attr.name !== 'role') button.setAttribute(attr.name, attr.value);
      button.append(...day.childNodes); day.replaceWith(button);
    });
    host.onkeydown = e => {
      const day = e.target.closest('.ck-day'); if (!day || day.tagName !== 'BUTTON') return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (step == null) return;
      e.preventDefault(); e.stopPropagation();
      const days = [...host.querySelectorAll('button.ck-day')]; days[days.indexOf(day) + step]?.focus();
    };
    host.onclick = e => {
      const n = e.target.closest('[data-ck-nav]'); if (n) return h.onNav?.(+n.dataset.ckNav);
      const b = e.target.closest('[data-ck-bar]'); if (b) return h.onBar?.(b.dataset.ckBar, b);
      const it = e.target.closest('[data-ck-id]'); if (it && h.onItem) return h.onItem(it.dataset.ckId, it);
      const ad = e.target.closest('[data-ck-add]'); if (ad) return h.onAdd?.(ad.dataset.ckAdd, ad);
      const m = e.target.closest('[data-ck-more]');
      if (m) { const d = m.dataset.ckMore, f = h.onMore || h.onDay; if (f) return f(d, m); const on = !opened.has(d); opened[on ? 'add' : 'delete'](d); return expand(host, d, on); }
      const d = e.target.closest('[data-ck-date]'); if (d && h.onDay) return h.onDay(d.dataset.ckDate, d);
    };
  }

  // 모바일 주간: 맨 위 7일(또는 5일) 띠 — 요일·날짜(오늘 빨간 원, 고른 날 검은 원)·일정 점 최대 3개. 좌우로 밀면 onSwipe(±1)
  function strip({ start, n = 7, sel = '', holidays = {}, dots = () => [] }) {
    const t = today(); sel = sel || t;
    return `<div class="ck-strip" style="--n:${n}" role="tablist" aria-label="이번 주">${Array.from({ length: n }, (_, i) => { const d = shift(start, i), w = new Date(d + 'T00:00:00').getDay(), c = (dots(d) || []).slice(0, 3);
      return `<button type="button" role="tab" class="ck-sd${d === t ? ' today' : ''}${d === sel ? ' sel' : ''}${holName(holidays[d]) || w === 0 ? ' sun' : w === 6 ? ' sat' : ''}" data-ck-strip="${d}" aria-selected="${d === sel}" aria-label="${+d.slice(5, 7)}월 ${+d.slice(8)}일 ${WD[w]}요일${c.length ? ', 일정 있음' : ''}"><small>${WD[w]}</small><b>${+d.slice(8)}</b><span>${c.map(x => `<i style="background:${esc(x)}"></i>`).join('')}</span></button>`; }).join('')}</div>`;
  }
  // 모바일 주간 목록: 날짜 머리 한 줄 + ● 시간 제목 줄, 빈 날은 "일정 없음" 한 줄. items(d) → [{id,text,time,sub,color,half,done}]
  function agenda({ start, n = 7, holidays = {}, items = () => [], add = false }) {
    const t = today();
    return `<div class="ck-ag">${Array.from({ length: n }, (_, i) => { const d = shift(start, i), w = new Date(d + 'T00:00:00').getDay(), hol = holName(holidays[d]), list = items(d) || [];
      return `<section class="ck-agd${d === t ? ' today' : ''}${hol || w === 0 ? ' sun' : w === 6 ? ' sat' : ''}${list.length ? '' : ' empty'}" data-ck-date="${d}"><div class="ck-agh"><b>${+d.slice(8)}</b><span>${WD[w]}요일${hol ? ` · <em>${esc(hol)}</em>` : ''}</span>${add ? `<button type="button" class="ck-agadd" data-ck-add="${d}" aria-label="${+d.slice(5, 7)}월 ${+d.slice(8)}일 추가">+ 추가</button>` : ''}</div>`
        + (list.length ? list.map(it => `<button type="button" class="ck-row${it.half ? ' half' : ''}${it.done ? ' done' : ''}" ${it.id != null ? `data-ck-id="${esc(it.id)}"` : ''} style="--c:${esc(it.color || '#8e8e93')}" title="${esc(it.title || it.text)}"><i></i><small>${esc(it.time || '')}</small><span>${esc(it.text)}</span>${it.sub ? `<em>${esc(it.sub)}</em>` : ''}</button>`).join('') : '<p class="ck-agnone">일정 없음</p>') + '</section>'; }).join('')}</div>`;
  }
  // 띠 연결: 날짜 누르면 onPick(d), 좌우 스와이프 onSwipe(±1)
  function bindStrip(el, { onPick, onSwipe }) {
    el.addEventListener('click', e => { const b = e.target.closest('[data-ck-strip]'); if (!b) return; el.querySelectorAll('.ck-sd.sel').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-selected', 'false'); }); b.classList.add('sel'); b.setAttribute('aria-selected', 'true'); onPick?.(b.dataset.ckStrip); });
    let x0 = null, y0 = 0;
    el.addEventListener('touchstart', e => { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchcancel', () => { x0 = null; });
    el.addEventListener('touchend', e => { if (x0 == null || e.touches.length || !e.changedTouches.length) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe?.(dx < 0 ? 1 : -1); }, { passive: true });
  }
  const narrow = () => matchMedia('(max-width:600px)').matches;
  // 선택 표시만 바꾸기(다시 그리지 않음)
  function select(host, d) { host.querySelectorAll('.ck-day.sel').forEach(x => x.classList.remove('sel')); host.querySelector(`.ck-day[data-ck-date="${d}"]`)?.classList.add('sel'); }
  const navMonth = (month, n) => n ? iso(new Date(+month.slice(0, 4), +month.slice(5, 7) - 1 + n, 1)).slice(0, 7) : today().slice(0, 7);
  window.CalKit = { head, grid, bind, select, navMonth, today, shift, sun, WD, strip, agenda, bindStrip, narrow };
})();
