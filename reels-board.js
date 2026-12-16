/* 릴스 보드 팝업(공통 모듈): 트렐로식 단계 칸 + 작은 카드(제목·출처·경과일·다음 단계 버튼). 영상 기획 시트 한 행 = 카드 한 장.
 * ReelsBoard.open({ items, hwDate(row)→'YYYY-MM-DD'|'', today, onStep(item, step) → Promise, onClose })
 * items: reelsPlan 항목 { row, title, type, shot, edit, at, ref } — 업로드 끝난 것·기각은 서버에서 이미 빠짐 */
(() => {
  const ST = ['기획', '촬영 대기', '촬영본 보유', '업로드 대기'], ORDER = [0, 1, 2, 3];
  const SRC = { 숙제: ['hw', '원장님 숙제'], 릴스촬영: ['in', '내부촬영'], 내부촬영: ['me', '마케터 직접'] };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const stage = p => p.type === '미배치' ? 0 : !p.shot ? 1 : !p.edit ? 2 : 3;
  const ymd = t => { const m = String(t || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  let fsrc = '';

  function open({ items, hwDate = () => '', today, onStep, onClose }) {
    document.querySelector('.rb-wrap')?.remove();
    const w = document.createElement('div');
    w.className = 'rb-wrap';
    w.innerHTML = `<div class="rb-dim"></div><section class="rb" role="dialog" aria-modal="true" aria-labelledby="rbTitle">
      <header class="rb-head"><h2 id="rbTitle">릴스 보드</h2><button type="button" class="rb-x" aria-label="닫기">✕</button></header>
      <div class="rb-stats"></div><div class="rb-pipe" role="group" aria-label="단계로 이동"></div><div class="rb-src" role="group" aria-label="출처로 거르기"></div>
      <div class="rb-cols"></div>
      <p class="rb-foot">버튼을 누르면 영상 기획 시트에 반영되고 오늘 완료 업무에 들어갑니다. 되돌리기는 릴스 업무 칸의 단계 버튼에서.</p></section>`;
    document.body.append(w);
    const $ = s => w.querySelector(s);
    const ageOf = p => { const g = stage(p), from = ymd(p.at) || (g === 1 && p.type === '숙제' ? hwDate(p.row) : ''); return from ? Math.max(0, days(from, today)) : null; };
    const late = (p, d) => d != null && (stage(p) === 2 ? d >= 14 : stage(p) === 1 && p.type === '숙제' && d >= 7);
    const warn = (p, d) => d != null && stage(p) === 2 && d >= 7;
    const btn = p => { const g = stage(p); if (g === 1) return [p.type === '숙제' ? '받음' : '촬영함', '촬영']; if (g === 2) return ['편집 완료', '편집']; if (g === 3) return ['올림', '업로드']; return null; };
    const paint = () => {
      const all = items.map(p => ({ p, g: stage(p), d: ageOf(p) })), n = g => all.filter(x => x.g === g).length;
      const old = all.filter(x => x.g === 2 && x.d >= 14).length, hwWait = all.filter(x => x.g === 1 && x.p.type === '숙제').length;
      $('.rb-stats').innerHTML = [['숙제 미제출', hwWait, hwWait ? 'r' : ''], ['촬영본 보유', n(2) + (old ? ` (14일+ ${old})` : ''), old ? 'o' : ''], ['업로드 대기', n(3)], ['촬영 대기', n(1)]]
        .map(([l, v, c]) => `<span class="${c || ''}">${l}<b>${v}</b></span>`).join('');
      $('.rb-pipe').innerHTML = ORDER.map(i => `<button type="button" class="${i === 2 && old ? 'hot' : ''}" data-g="${i}">${ST[i]}<b>${n(i)}</b></button>`).join('');
      $('.rb-src').innerHTML = `<button type="button" class="${fsrc ? '' : 'on'}" data-s="">전체</button>` + Object.values(SRC).map(([k, l]) => `<button type="button" class="${fsrc === k ? 'on' : ''}" data-s="${k}"><i class="rb-dot rb-${k}"></i>${l}</button>`).join('');
      const rows = all.filter(x => !fsrc || (SRC[x.p.type] || [])[0] === fsrc);
      $('.rb-cols').innerHTML = ORDER.map(g => { const rs = rows.filter(x => x.g === g).sort((a, b) => (b.d ?? -1) - (a.d ?? -1));
        return `<section class="rb-col${g === 2 ? ' mine' : ''}" data-g="${g}" aria-label="${ST[g]}"><h3><span>${ST[g]}</span><span>${rs.length}</span></h3><div class="rb-cards">` + rs.map(({ p, d }) => { const s = SRC[p.type], b = btn(p), a = late(p, d) ? 'a2' : warn(p, d) ? 'a1' : '';
          return `<article class="rb-card${a === 'a2' ? ' late' : ''}"><div class="rb-t">${/^https?:/.test(p.ref || '') ? `<a href="${esc(p.ref)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title)}</div>
            <div class="rb-meta"><span class="rb-src-l"><i class="rb-dot rb-${s ? s[0] : 'none'}"></i>${s ? s[1] : '미배치'}</span><span class="rb-age ${a}">${d == null ? '' : 'D+' + d}</span>
            ${b ? `<button type="button" class="rb-go" data-row="${p.row}" data-step="${b[1]}">${b[0]}</button>` : ''}</div></article>`; }).join('') + (rs.length ? '' : '<p class="rb-empty">없음</p>') + '</div></section>'; }).join('');
    };
    const close = () => { release?.(); w.remove(); onClose?.(); };
    $('.rb-dim').onclick = $('.rb-x').onclick = close;
    const release = window.UiKit?.focusScope(w, { onEscape: close, background: [document.querySelector('.app')] });
    $('.rb-pipe').onclick = e => { const b = e.target.closest('button'); if (!b) return; w.querySelector(`.rb-col[data-g="${b.dataset.g}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' }); };
    $('.rb-src').onclick = e => { const b = e.target.closest('button'); if (!b) return; fsrc = b.dataset.s; paint(); };
    $('.rb-cols').onclick = async e => {
      const b = e.target.closest('.rb-go'); if (!b || b.disabled) return;
      const p = items.find(x => String(x.row) === b.dataset.row); if (!p) return;
      b.disabled = true; b.textContent = '저장 중';
      try { await onStep(p, b.dataset.step); if (b.dataset.step === '업로드') items.splice(items.indexOf(p), 1); } catch { /* onStep 이 토스트로 알림 */ }
      paint();
    };
    paint(); $('.rb-x').focus(); if (matchMedia('(max-width: 760px)').matches) w.querySelector('.rb-col.mine')?.scrollIntoView({ inline: 'start', block: 'nearest' }); // 모바일: 내 일(촬영본 보유)부터
    return { refresh: paint, close };
  }
  window.ReelsBoard = { open, stage };
})();
