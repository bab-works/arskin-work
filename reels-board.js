/* 릴스 보드(공통 모듈): 트렐로식 칸 보드. 영상 기획 시트 한 행 = 카드 한 장.
 * 칸: 기획(미배치) · 촬영 대기 · 촬영본 보유 · 업로드 대기 · 올림. 카드를 끌어 다른 칸에 놓으면 단계가 바뀐다(앞뒤 모두).
 * 제목은 눌러서 바로 고치고(Enter 저장, Esc 취소), ↗ 는 레퍼런스/영상 링크.
 * ReelsBoard.open({ items, hwDate(row), today, onMove(item, toStage) → Promise, onRename(item, title) → Promise, onClose })
 * items: reelsPlan 항목 { row, title, type, shot, edit, up, at, ref } — 앱이 onMove 안에서 항목 값을 바꾼다 */
(() => {
  const COLS = ['기획', '촬영 대기', '촬영본 보유', '업로드 대기', '올림'];
  const SRC = { 숙제: ['hw', '원장님 숙제'], 릴스촬영: ['in', '내부촬영'], 내부촬영: ['me', '마케터 직접'], 미배치: ['none', '배치 전'] };
  const GROUP_ORDER = ['숙제', '릴스촬영', '내부촬영', '미배치'], FOLD = 8;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const stage = p => p.up ? 4 : p.type === '미배치' ? 0 : !p.shot ? 1 : !p.edit ? 2 : 3;
  const ymd = t => { const m = String(t || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const opened = new Set();

  function open({ items, hwDate = () => '', today, onMove, onRename, onClose }) {
    document.querySelector('.rb-wrap')?.remove();
    const w = document.createElement('div');
    w.className = 'rb-wrap';
    w.innerHTML = `<div class="rb-dim"></div><section class="rb" role="dialog" aria-modal="true" aria-labelledby="rbTitle">
      <header class="rb-head"><h2 id="rbTitle">릴스 보드</h2><p class="rb-hint">${matchMedia('(pointer: coarse)').matches ? '카드를 길게 눌러 끌면' : '카드를 끌어'} 다른 칸에 놓으면 단계가 바뀌어요. 제목을 누르면 고칠 수 있어요.</p><div class="rb-tabs" role="group" aria-label="칸으로 이동"></div><button type="button" class="rb-x" aria-label="닫기">✕</button></header>
      <div class="rb-cols"></div></section>`;
    document.body.append(w);
    const $ = s => w.querySelector(s);
    const ageOf = p => { const from = ymd(p.at) || (stage(p) === 1 && p.type === '숙제' ? hwDate(p.row) : ''); return from ? Math.max(0, days(from, today)) : null; };
    const level = (g, p, d) => d == null ? '' : g === 2 ? (d >= 14 ? 'a2' : d >= 7 ? 'a1' : '') : g === 1 && p.type === '숙제' ? (d >= 7 ? 'a2' : d >= 3 ? 'a1' : '') : '';
    const card = (g, { p, d }) => { const a = level(g, p, d), link = /^https?:/.test(p.ref || '');
      return `<li class="rb-card${a ? ' ' + a : ''}" data-row="${p.row}"><span class="rb-t" role="button" tabindex="0" title="눌러서 제목 고치기">${esc(p.title)}</span>`
        + (link ? `<a class="rb-ln" href="${esc(p.ref)}" target="_blank" rel="noopener" aria-label="링크 열기">↗</a>` : '')
        + `<span class="rb-age">${g === 4 || d == null ? '' : 'D+' + d}</span></li>`; };
    const paint = () => {
      const all = items.map(p => ({ p, g: stage(p), d: ageOf(p) }));
      const cols = COLS.map((name, g) => {
        const rs = all.filter(x => x.g === g).sort((a, b) => (b.d ?? -1) - (a.d ?? -1) || a.p.row - b.p.row);
        const hot = rs.filter(x => level(g, x.p, x.d) === 'a2').length;
        const groups = g === 0 || g === 4 ? [['', rs]] : GROUP_ORDER.map(t => [t, rs.filter(x => x.p.type === t)]).filter(([, l]) => l.length);
        const body = groups.map(([t, l]) => { const key = g + t, more = l.length > FOLD && !opened.has(key), shown = more ? l.slice(0, FOLD) : l;
          return (t ? `<h4 class="rb-grp"><i class="rb-dot rb-${SRC[t][0]}"></i>${SRC[t][1]}<span>${l.length}</span></h4>` : '') + `<ul class="rb-cards">${shown.map(x => card(g, x)).join('')}</ul>`
            + (more ? `<button type="button" class="rb-more" data-k="${key}">${l.length - FOLD}개 더 보기</button>` : ''); }).join('');
        const empty = g === 4 ? '업로드한 카드를 여기로 끌어 놓으면 올림으로 기록돼요' : '비어 있어요';
        return { g, name, n: rs.length, hot, html: `<section class="rb-col c${g}" data-g="${g}" aria-label="${name}"><h3>${name}<span>${rs.length}</span>${hot ? `<em>${g === 2 ? '14일+' : '숙제 7일+'} ${hot}</em>` : ''}</h3><div class="rb-scroll">${rs.length ? body : `<p class="rb-empty">${empty}</p>`}</div></section>` };
      });
      $('.rb-tabs').innerHTML = cols.map(c => `<button type="button" data-g="${c.g}"${c.hot ? ' class="hot"' : ''}>${c.name} <b>${c.n}</b></button>`).join('');
      $('.rb-cols').innerHTML = cols.map(c => c.html).join('');
    };
    const itemOf = el => items.find(x => String(x.row) === el?.closest('.rb-card')?.dataset.row);
    const move = async (p, to) => {
      if (stage(p) === to) return;
      w.querySelector(`.rb-card[data-row="${p.row}"]`)?.classList.add('saving');
      try { await onMove(p, to); } catch { /* onMove 가 토스트로 알림 */ }
      paint();
    };
    // 제목 바로 고치기
    const edit = t => {
      const p = itemOf(t); if (!p || t.isContentEditable) return;
      const was = p.title; t.contentEditable = 'plaintext-only'; t.classList.add('editing'); t.focus();
      const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r);
      const done = async save => { t.onblur = t.onkeydown = null; t.contentEditable = 'false'; t.classList.remove('editing');
        const v = t.textContent.trim(); if (!save || !v || v === was) { t.textContent = was; return; }
        p.title = v; try { await onRename(p, v); } catch { p.title = was; t.textContent = was; } };
      t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); done(true); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
      t.onblur = () => done(true);
    };
    // 끌어 옮기기: 마우스는 조금 움직이면, 터치는 길게(0.3초) 누르면 집는다. 칸 위에 놓으면 그 단계로
    let drag = null, justDragged = false;
    const colAt = (x, y) => document.elementFromPoint(x, y)?.closest('.rb-col');
    const endDrag = async ok => {
      if (!drag) return; const { ghost, src, p, over, timer } = drag; clearTimeout(timer); drag = null;
      removeEventListener('pointermove', onPtrMove); removeEventListener('pointerup', onPtrUp); removeEventListener('pointercancel', onPtrCancel);
      if (ghost) { justDragged = true; setTimeout(() => { justDragged = false; }, 60); } ghost?.remove(); src.classList.remove('lifted'); w.querySelectorAll('.rb-col.drop').forEach(c => c.classList.remove('drop')); w.classList.remove('rb-dragging');
      if (ok && ghost && over) await move(p, +over.dataset.g);
    };
    const lift = () => { const r = drag.src.getBoundingClientRect(), g = drag.src.cloneNode(true);
      g.className = 'rb-card rb-ghost'; Object.assign(g.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' }); document.body.append(g);
      drag.ghost = g; drag.dx = drag.x - r.left; drag.dy = drag.y - r.top; drag.src.classList.add('lifted'); w.classList.add('rb-dragging'); navigator.vibrate?.(10); };
    function onPtrMove(e) {
      if (!drag) return;
      if (!drag.ghost) { if (drag.touch) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) endDrag(false); return; } if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; lift(); }
      e.preventDefault();
      drag.ghost.style.left = e.clientX - drag.dx + 'px'; drag.ghost.style.top = e.clientY - drag.dy + 'px';
      const c = colAt(e.clientX, e.clientY); if (c !== drag.over) { drag.over?.classList.remove('drop'); drag.over = c && c.dataset.g !== String(stage(drag.p)) ? c : null; drag.over?.classList.add('drop'); }
      const box = $('.rb-cols').getBoundingClientRect(); // 가장자리에서 옆으로 자동 스크롤(모바일)
      if (e.clientX > box.right - 40) $('.rb-cols').scrollLeft += 12; else if (e.clientX < box.left + 40) $('.rb-cols').scrollLeft -= 12;
    }
    function onPtrUp() { endDrag(true); }
    function onPtrCancel() { endDrag(false); }
    $('.rb-cols').addEventListener('pointerdown', e => {
      const c = e.target.closest('.rb-card'); if (!c || e.button > 0 || e.target.closest('a,.editing')) return;
      const p = itemOf(c); if (!p) return;
      drag = { src: c, p, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
      if (drag.touch) drag.timer = setTimeout(() => { if (drag && !drag.ghost) lift(); }, 300);
      addEventListener('pointermove', onPtrMove, { passive: false }); addEventListener('pointerup', onPtrUp); addEventListener('pointercancel', onPtrCancel);
    });
    $('.rb-cols').addEventListener('touchmove', e => { if (drag?.ghost) e.preventDefault(); }, { passive: false }); // 집은 뒤엔 화면이 따라 스크롤되지 않게
    $('.rb-cols').addEventListener('contextmenu', e => { if (drag) e.preventDefault(); });
    $('.rb-cols').onclick = e => {
      const m = e.target.closest('.rb-more'); if (m) { opened.add(m.dataset.k); return paint(); }
      const t = e.target.closest('.rb-t'); if (t && !justDragged) edit(t);
    };
    $('.rb-cols').onkeydown = e => { const t = e.target.closest('.rb-t'); if (t && !t.isContentEditable && e.key === 'Enter') { e.preventDefault(); edit(t); } };
    const close = () => { endDrag(false); release?.(); w.remove(); onClose?.(); };
    $('.rb-dim').onclick = $('.rb-x').onclick = close;
    const release = window.UiKit?.focusScope(w, { onEscape: () => { if (!document.querySelector('.reel-pop')) close(); }, background: [document.querySelector('.app')] });
    $('.rb-tabs').onclick = e => { const b = e.target.closest('button'); if (b) w.querySelector(`.rb-col[data-g="${b.dataset.g}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' }); };
    paint(); $('.rb-x').focus();
    if (matchMedia('(max-width: 760px)').matches) w.querySelector('.rb-col.c2')?.scrollIntoView({ inline: 'start', block: 'nearest' }); // 모바일: 내 일(촬영본 보유)부터
    return { refresh: paint, close };
  }
  window.ReelsBoard = { open, stage };
})();
