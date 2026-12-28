/* 릴스 보드(공통 모듈): 트렐로식 칸 보드. 영상 기획 시트 한 행 = 카드 한 장. 일간보고서(릴스 담당)와 원장님 워크시트가 같은 보드를 쓴다.
 * 칸: 미배치 · 숙제 · 내부촬영 · 촬영본 보유 · 업로드(최근 7일). 카드를 끌어 다른 칸에 놓으면 단계가 바뀐다(앞뒤 모두).
 * 숙제·내부촬영은 위 국내 / 아래 국외(시트 타겟팅 '영어')로 나뉘고, 선 위아래로 끌면 타겟팅이 바뀐다. 내부촬영 칸 = 방식 '릴스촬영'(원장님 내부 촬영 리스트) + '내부촬영'(마케터 직접)
 * 제목은 눌러서 바로 고치고(Enter 저장, Esc 취소), ↗ 는 레퍼런스/영상 링크, ⋯ 는 기각·삭제. 제목 줄을 누르면 접고 편다(이 기기에 기억, 처음엔 접힘).
 * const b = ReelsBoard.mount(host, { onMove(item, toStage, kind?), onRename(item, title), onAdd(title), onReject(item), onDelete(item) }) — 모두 Promise
 * b.update({ items, today, hwDate(row), readOnly }) — 여러 번 불러도 된다. 끌거나 입력하는 중이면 끝난 뒤에 다시 그린다
 * items: reelsPlan 항목 { row, title, kind, type, shot, edit, up, at, ref } — 앱이 onMove 안에서 항목 값을 바꾼다 */
(() => {
  const COLS = ['미배치', '숙제', '내부촬영', '촬영본 보유', '업로드'], FOLD = 8;
  const LANES = [['국내', '국내'], ['영어', '국외']], hasLanes = g => g === 1 || g === 2, laneOf = p => p.kind === '영어' ? '영어' : '국내';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const stage = p => p.up ? 4 : p.type === '미배치' ? 0 : p.shot ? 3 : p.type === '숙제' ? 1 : /^(내부|릴스)촬영$/.test(p.type) ? 2 : 0;
  const ymd = t => { const m = String(t || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const HOT = g => g === 3 ? '14일+' : '7일+';
  const opened = new Set();

  function mount(w, { onMove, onRename, onAdd, onReject, onDelete }) {
    let items = [], hwDate = () => '', today = '', readOnly = false, html = '', later = false, open = false;
    try { open = localStorage.reelsBoardOpen === '1'; } catch {}
    w.classList.add('rb');
    w.innerHTML = `<h2 class="rb-head"><button type="button" class="rb-toggle" aria-controls="rbBody"><span class="rb-name">릴스 보드</span><span class="rb-sub"><span class="rb-sum"></span><span class="rb-hint">${matchMedia('(pointer: coarse)').matches ? '카드를 길게 눌러 끌면' : '카드를 끌어 옮기면'} 단계가 바뀌어요. 제목을 누르면 고칠 수 있어요.</span></span><span class="rb-chev"></span></button></h2>
      <div class="rb-fold" id="rbBody"><div class="rb-in"><div class="rb-tabs" role="group" aria-label="칸으로 이동"></div><div class="rb-cols"></div></div></div>`;
    const $ = s => w.querySelector(s);
    const setOpen = v => { open = v; w.classList.toggle('open', v); $('.rb-toggle').setAttribute('aria-expanded', v); $('.rb-chev').textContent = v ? '접기' : '펼치기'; $('.rb-fold').inert = !v; };
    $('.rb-toggle').onclick = () => { setOpen(!open); closeMenu(); try { localStorage.reelsBoardOpen = open ? '1' : '0'; } catch {} };
    setOpen(open);
    const ageOf = p => { const from = ymd(p.at) || (stage(p) === 1 ? hwDate(p.row) : ''); return from ? Math.max(0, days(from, today)) : null; };
    const level = (g, p, d) => d == null ? '' : g === 3 ? (d >= 14 ? 'a2' : d >= 7 ? 'a1' : '') : g === 1 ? (d >= 7 ? 'a2' : d >= 3 ? 'a1' : '') : '';
    const card = (g, { p, d }) => { const a = level(g, p, d), link = /^https?:/.test(p.ref || '');
      return `<li class="rb-card${a ? ' ' + a : ''}" data-row="${p.row}"><span class="rb-t"${readOnly ? '' : ' role="button" tabindex="0"'}${readOnly ? '' : ' title="눌러서 제목 고치기"'}>${esc(p.title)}</span>`
        + (link ? `<a class="rb-ln" href="${esc(p.ref)}" target="_blank" rel="noopener" aria-label="링크 열기">↗</a>` : '')
        + (g === 4 || d == null ? '' : `<span class="rb-age">D+${d}</span>`)
        + (readOnly ? '' : `<button type="button" class="rb-more-btn" aria-haspopup="menu" aria-label="${esc(p.title)} 더 보기">⋯</button>`) + '</li>'; };
    // 끄는 중·제목 고치는 중·추가 칸에 쓰는 중에는 다시 그리지 않는다(글자나 카드가 사라지지 않게)
    const busy = () => !!drag || !!$('.rb-t.editing') || !!($('.rb-add') === document.activeElement && $('.rb-add')?.value);
    const flush = () => setTimeout(() => { if (later) paint(); }, 0);
    const paint = () => {
      if (busy()) { later = true; return; }
      later = false;
      const all = items.map(p => ({ p, g: stage(p), d: ageOf(p) }));
      const cols = COLS.map((name, g) => {
        const rs = all.filter(x => x.g === g).sort((a, b) => (b.d ?? -1) - (a.d ?? -1) || a.p.row - b.p.row);
        const hot = rs.filter(x => level(g, x.p, x.d) === 'a2').length;
        const list = (l, key) => { const more = l.length > FOLD && !opened.has(key), shown = more ? l.slice(0, FOLD) : l;
          return `<div class="rb-scroll">${l.length ? `<ul class="rb-cards">${shown.map(x => card(g, x)).join('')}</ul>` : `<p class="rb-empty">${g === 4 ? '올린 영상의 카드를 여기로 끌어 놓으세요' : '비어 있어요'}</p>`}`
            + (more ? `<button type="button" class="rb-more" data-k="${key}">${l.length - FOLD}개 더 보기</button>` : '') + '</div>'; };
        const body = !hasLanes(g) ? list(rs, String(g)) : LANES.map(([k, label]) => { const l = rs.filter(x => laneOf(x.p) === k);
          return `<div class="rb-lane${l.length > 3 ? ' big' : ''}" data-g="${g}" data-kind="${k}" role="group" aria-label="${name} ${label}"><h4>${label}<span>${l.length}</span></h4>${list(l, g + k)}</div>`; }).join('');
        return { g, name, n: rs.length, hot, html: `<section class="rb-col c${g}" data-g="${g}" aria-label="${name}"><h3>${name}<span>${rs.length}</span>${hot ? `<em>${HOT(g)} ${hot}</em>` : g === 4 ? '<small>최근 7일</small>' : ''}</h3>${body}${g === 2 && !readOnly ? '<input class="rb-add" maxlength="200" placeholder="+ 추가 (Enter)" aria-label="새 릴스 제목">' : ''}</section>` };
      });
      $('.rb-sum').innerHTML = cols.map(c => `<span>${c.name} <b>${c.n}</b>${c.hot ? ` <em>${HOT(c.g)} ${c.hot}</em>` : ''}</span>`).join('<i aria-hidden="true">·</i>');
      const next = cols.map(c => c.html).join(''); if (next === html) return; html = next;
      const box = $('.rb-cols'), x = box.scrollLeft, ys = [...box.querySelectorAll('.rb-scroll')].map(n => n.scrollTop), typing = $('.rb-add') === document.activeElement && !!$('.rb-add'), draft = $('.rb-add')?.value || '';
      closeMenu();
      $('.rb-tabs').innerHTML = cols.map(c => `<button type="button" data-g="${c.g}"${c.hot ? ' class="hot"' : ''}>${c.name} <b>${c.n}</b></button>`).join('');
      box.innerHTML = next; box.scrollLeft = x; box.querySelectorAll('.rb-scroll').forEach((n, i) => { n.scrollTop = ys[i] || 0; });
      if (draft) $('.rb-add').value = draft; if (typing) $('.rb-add')?.focus({ preventScroll: true });
    };
    const itemOf = el => items.find(x => String(x.row) === el?.closest('.rb-card')?.dataset.row);
    const stays = (p, c) => +c.dataset.g === stage(p) && (!c.dataset.kind || c.dataset.kind === laneOf(p));
    const move = async (p, to, kind) => {
      w.querySelector(`.rb-card[data-row="${p.row}"]`)?.classList.add('saving');
      try { await onMove(p, to, kind); } catch { /* onMove 가 토스트로 알림 */ }
      html = ''; paint();
    };
    // 제목 바로 고치기
    const edit = t => {
      const p = itemOf(t); if (readOnly || !p || t.isContentEditable) return;
      const was = p.title; t.contentEditable = 'plaintext-only'; t.classList.add('editing'); t.focus();
      const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r);
      const done = async save => { t.onblur = t.onkeydown = null; t.contentEditable = 'false'; t.classList.remove('editing');
        const v = t.textContent.trim(); if (!save || !v || v === was) { t.textContent = was; return flush(); }
        p.title = v; try { await onRename(p, v); } catch { p.title = was; t.textContent = was; } flush(); };
      t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); done(true); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
      t.onblur = () => done(true);
    };
    // 끌어 옮기기: 마우스는 조금 움직이면, 터치는 길게(0.3초) 누르면 집는다. 칸(숙제·내부촬영은 국내/국외 줄) 위에 놓으면 그 단계로
    let drag = null, justDragged = false;
    const colAt = (x, y) => document.elementFromPoint(x, y)?.closest('.rb-lane,.rb-col');
    const endDrag = async ok => {
      if (!drag) return; const { ghost, src, p, over, timer } = drag; clearTimeout(timer); drag = null;
      removeEventListener('pointermove', onPtrMove); removeEventListener('pointerup', onPtrUp); removeEventListener('pointercancel', onPtrCancel);
      if (ghost) { justDragged = true; setTimeout(() => { justDragged = false; }, 60); } ghost?.remove(); src.classList.remove('lifted'); w.querySelectorAll('.drop').forEach(c => c.classList.remove('drop')); w.classList.remove('rb-dragging');
      if (ok && ghost && over) await move(p, +over.dataset.g, over.dataset.kind); else flush();
    };
    const lift = () => { const r = drag.src.getBoundingClientRect(), g = drag.src.cloneNode(true);
      g.className = 'rb-card rb-ghost'; Object.assign(g.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' }); document.body.append(g);
      drag.ghost = g; drag.dx = drag.x - r.left; drag.dy = drag.y - r.top; drag.src.classList.add('lifted'); w.classList.add('rb-dragging'); navigator.vibrate?.(10); };
    function onPtrMove(e) {
      if (!drag) return;
      if (!drag.ghost) { if (drag.touch) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) endDrag(false); return; } if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; lift(); }
      e.preventDefault();
      drag.ghost.style.left = e.clientX - drag.dx + 'px'; drag.ghost.style.top = e.clientY - drag.dy + 'px';
      const c = colAt(e.clientX, e.clientY); if (c !== drag.over) { drag.over?.classList.remove('drop'); drag.over = c && !stays(drag.p, c) ? c : null; drag.over?.classList.add('drop'); }
      const box = $('.rb-cols').getBoundingClientRect(); // 가장자리에서 옆으로 자동 스크롤(모바일)
      if (e.clientX > box.right - 40) $('.rb-cols').scrollLeft += 12; else if (e.clientX < box.left + 40) $('.rb-cols').scrollLeft -= 12;
    }
    function onPtrUp() { endDrag(true); }
    function onPtrCancel() { endDrag(false); }
    $('.rb-cols').addEventListener('pointerdown', e => {
      const c = e.target.closest('.rb-card'); if (readOnly || drag || !c || e.button > 0 || e.target.closest('a,button,.editing')) return;
      const p = itemOf(c); if (!p) return;
      drag = { src: c, p, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
      if (drag.touch) drag.timer = setTimeout(() => { if (drag && !drag.ghost) lift(); }, 300);
      addEventListener('pointermove', onPtrMove, { passive: false }); addEventListener('pointerup', onPtrUp); addEventListener('pointercancel', onPtrCancel);
    });
    $('.rb-cols').addEventListener('touchmove', e => { if (drag?.ghost) e.preventDefault(); }, { passive: false }); // 집은 뒤엔 화면이 따라 스크롤되지 않게
    $('.rb-cols').addEventListener('contextmenu', e => { if (drag) e.preventDefault(); });
    $('.rb-cols').onclick = e => {
      const m = e.target.closest('.rb-more'); if (m) { opened.add(m.dataset.k); return paint(); }
      const o = e.target.closest('.rb-more-btn'); if (o) return openMenu(o);
      const t = e.target.closest('.rb-t'); if (t && !justDragged) edit(t);
    };
    $('.rb-cols').onkeydown = e => { const t = e.target.closest('.rb-t'); if (t && !t.isContentEditable && e.key === 'Enter') { e.preventDefault(); edit(t); } };
    // 직접 추가: 내부촬영 칸 맨 아래(Enter)
    $('.rb-cols').addEventListener('keydown', async e => {
      const n = e.target; if (!n.matches('.rb-add') || e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault(); const v = n.value.trim(); if (!v || n.readOnly) return;
      n.readOnly = true; try { await onAdd(v); n.value = ''; } catch { /* onAdd 가 토스트로 알림 */ } n.readOnly = false; html = ''; paint();
    });
    $('.rb-cols').addEventListener('focusout', flush);
    // ⋯ 기각·삭제
    let menu = null, menuBtn = null;
    function closeMenu(focus) { if (!menu) return; menu.remove(); menu = null; removeEventListener('pointerdown', offMenu, true); removeEventListener('scroll', offMenu, true); menuBtn.setAttribute('aria-expanded', 'false'); if (focus) menuBtn.focus(); }
    function offMenu(e) { if (e.type === 'scroll' || !(menu.contains(e.target) || menuBtn.contains(e.target))) closeMenu(); }
    function openMenu(b) {
      const again = menu && menuBtn === b; closeMenu(); if (again) return;
      const p = itemOf(b), r = b.getBoundingClientRect(); if (!p) return;
      menuBtn = b; b.setAttribute('aria-expanded', 'true'); menu = document.createElement('div'); menu.className = 'rb-menu'; menu.setAttribute('role', 'menu');
      menu.innerHTML = '<button type="button" role="menuitem" data-do="reject">기각</button><button type="button" role="menuitem" class="danger" data-do="delete">삭제</button>';
      document.body.append(menu); const h = menu.offsetHeight;
      Object.assign(menu.style, { left: Math.max(8, r.right - menu.offsetWidth) + 'px', top: (r.bottom + 4 + h > innerHeight - 8 ? r.top - 4 - h : r.bottom + 4) + 'px' });
      menu.onclick = e => { const k = e.target.closest('[data-do]')?.dataset.do; if (!k) return; closeMenu(true); (k === 'reject' ? onReject : onDelete)(p); };
      menu.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); closeMenu(true); } if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); (document.activeElement.nextElementSibling || document.activeElement.previousElementSibling).focus(); } };
      menu.firstElementChild.focus({ preventScroll: true });
      addEventListener('pointerdown', offMenu, true); addEventListener('scroll', offMenu, true);
    }
    $('.rb-tabs').onclick = e => { const b = e.target.closest('button'), c = b && w.querySelector(`.rb-col[data-g="${b.dataset.g}"]`); if (c) $('.rb-cols').scrollTo({ left: c.offsetLeft - $('.rb-cols').offsetLeft - 14, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    return { update(o) { ({ items = items, hwDate = hwDate, today = today, readOnly = readOnly } = o); w.classList.toggle('ro', readOnly); paint(); } };
  }
  window.ReelsBoard = { mount, stage, COLS };
})();
