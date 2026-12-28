// 공통 접근성 동작: 서랍·슬라이드 패널의 초점과 스크롤 표의 키보드 접근.
// 화면을 다시 그리는 함수를 감싸면 그리는 동안 보던 스크롤 자리가 유지된다
window.keepScroll = fn => (...a) => {
  const x = scrollX, y = scrollY, out = fn(...a);
  if (Math.abs(scrollY - y) > 1) scrollTo({ left: x, top: y, behavior: 'instant' });
  return out;
};
// 누른 자리(at) 옆이나 아래에 뜨는 작은 창의 위치. 창의 실제 크기를 재서 화면 밖으로 잘리지 않게 한다.
// 기본: 아래로, 자리가 모자라면 위로. side: 왼쪽(모자라면 오른쪽)에 두고 아래가 모자라면 위로 올린다. at 이 없으면 가운데
window.placePop = (pop, at, { side = false, gap = 6 } = {}) => {
  const a = at?.getBoundingClientRect?.(), M = 8;
  const fit = () => {
    pop.style.maxHeight = ''; pop.style.overflowY = '';
    if (pop.offsetHeight > innerHeight - 2 * M) { pop.style.maxHeight = innerHeight - 2 * M + 'px'; pop.style.overflowY = 'auto'; }
    const w = pop.offsetWidth, h = pop.offsetHeight, up = !!a && !side && a.bottom + gap + h > innerHeight - M && a.top > innerHeight - a.bottom;
    const x = !a ? (innerWidth - w) / 2 : !side ? a.left : a.left - w - gap >= M || a.right + gap + w > innerWidth - M ? a.left - w - gap : a.right + gap;
    const y = !a ? (innerHeight - h) / 2 : side ? a.top : up ? a.top - gap - h : a.bottom + gap;
    pop.style.left = Math.max(M, Math.min(innerWidth - w - M, x)) + 'px';
    pop.style.top = Math.max(M, Math.min(innerHeight - h - M, y)) + 'px';
    pop.classList.toggle('pop-up', up);
  };
  fit(); window.placePop.last = { pop, fit };
};
addEventListener('resize', () => { const l = window.placePop.last; if (l?.pop.isConnected && l.pop.offsetHeight) l.fit(); });
(() => {
  const focusable = host => [...host.querySelectorAll('a[href],button,input,select,textarea,[tabindex],[contenteditable]')]
    .filter(el => !el.disabled && el.tabIndex >= 0 && !el.closest('[inert],[hidden],.hidden') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');

  function focusScope(host, { onEscape, returnFocus = document.activeElement, initialFocus, background = [] } = {}) {
    let active = true;
    const previous = background.filter(el => el && !el.contains(host)).map(el => [el, el.inert]);
    previous.forEach(([el]) => { el.inert = true; });
    const hadTabIndex = host.hasAttribute('tabindex');
    if (!hadTabIndex) host.tabIndex = -1;
    const first = () => (initialFocus?.isConnected ? initialFocus : focusable(host)[0] || host).focus({ preventScroll: true });
    const nativeDialog = () => { const d = document.querySelector('dialog[open]'); return d && !host.contains(d); };
    const keydown = e => {
      if (nativeDialog()) return;
      if (e.key === 'Escape' && onEscape) { e.preventDefault(); e.stopImmediatePropagation(); onEscape(); return; }
      if (e.key !== 'Tab') return;
      const controls = focusable(host), firstControl = controls[0], lastControl = controls.at(-1);
      if (!controls.length) { e.preventDefault(); host.focus(); }
      else if (e.shiftKey && (document.activeElement === firstControl || !host.contains(document.activeElement))) { e.preventDefault(); lastControl.focus(); }
      else if (!e.shiftKey && (document.activeElement === lastControl || !host.contains(document.activeElement))) { e.preventDefault(); firstControl.focus(); }
    };
    const focusin = e => { if (!nativeDialog() && !host.contains(e.target)) first(); };
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('focusin', focusin, true);
    first();
    return (restore = true) => {
      if (!active) return;
      active = false;
      document.removeEventListener('keydown', keydown, true);
      document.removeEventListener('focusin', focusin, true);
      previous.forEach(([el, inert]) => { el.inert = inert; });
      if (!hadTabIndex) host.removeAttribute('tabindex');
      if (restore && returnFocus?.isConnected && returnFocus.getClientRects().length) returnFocus.focus({ preventScroll: true });
    };
  }

  const regions = '.lv-table-wrap,.xs-wrap,.tr-wrap,.xn-wrap,.pm-scroll';
  function enhance(host) {
    const list = [...host.querySelectorAll(regions)];
    if (host.matches?.(regions)) list.push(host);
    list.forEach(el => {
      if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
      if (!el.hasAttribute('role')) el.setAttribute('role', 'region');
      if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', '표 · 좌우로 스크롤해 나머지 항목 보기');
    });
  }
  enhance(document);
  const observer = new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(n => { if (n instanceof Element) enhance(n); })));
  observer.observe(document.body, { childList: true, subtree: true });
  function editableCells(host, selector, label) {
    host.querySelectorAll(selector).forEach(cell => {
      if (cell.querySelector('input,button')) return;
      const button = document.createElement('button'); button.type = 'button'; button.className = 'ui-cell';
      button.setAttribute('aria-label', label(cell) + ' 수정');
      button.append(...cell.childNodes); cell.append(button);
    });
  }
  function keepEditing(host) {
    const field = document.activeElement;
    if (!host.contains(field) || !field.matches('input:not([type=checkbox]):not([type=radio]),textarea,select') || field.disabled) return () => {};
    let selector = field.tagName.toLowerCase();
    if (field.id) selector += '#' + CSS.escape(field.id);
    else {
      if (field.classList.length) selector += '.' + CSS.escape(field.classList[0]);
      for (const key of ['name', 'data-j', 'data-field']) if (field.hasAttribute(key)) selector += `[${key}="${CSS.escape(field.getAttribute(key))}"]`;
      const row = field.closest('[data-k],[data-row]');
      if (row) { const key = row.hasAttribute('data-k') ? 'data-k' : 'data-row'; selector = `[${key}="${CSS.escape(row.getAttribute(key))}"] ` + selector; }
    }
    if (host.querySelectorAll(selector).length !== 1) return () => {};
    const value = field.value, start = field.selectionStart, end = field.selectionEnd;
    return () => {
      const next = host.querySelector(selector); if (!next || next.disabled) return;
      next.value = value; next.focus({ preventScroll: true });
      if (start != null && next.setSelectionRange) next.setSelectionRange(start, end);
    };
  }
  // 공통 사진 올리기 도우미: 긴 변 1600px JPEG 로 줄이고(작은 GIF 는 그대로), base64 로 바꿔 서버에 보냄
  async function shrinkImage(f, max = 1600) {
    if (f.type === 'image/gif' && f.size < 4e6) return { blob: f, mime: 'image/gif' };
    const bmp = await createImageBitmap(f), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)), mime: 'image/jpeg' };
  }
  const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  // 공통 인스타 보기: 연결된 우리 계정 글은 영상·사진을 직접 보여 준다(인스타 삽입 화면은 연령 제한 글을 막음).
  // 우리 글 주소(파일 아님)는 화면이 한가할 때 한 묶음으로 미리 받아 기기에 두고(igWarm), 팝업은 그 주소로 바로 연다.
  // 묶음에 없는 우리 글만 서버 답을 기다린다. 다른 계정 참고 글은 삽입 화면을 바로 보여 주고, 목록에 아직 없는 우리 새 글일 때만 뒤에서 확인해 바꾼다.
  const igGot = new Map(); let igStore;
  const igSaved = () => { if (!igStore) try { igStore = JSON.parse(localStorage['c:ig'] || 'null'); } catch {} return igStore || (igStore = { t: 0, m: {} }); };
  const igAlive = (items, t) => items?.length && items.every(x => [x.url, x.thumb].filter(Boolean).every(v => { const oe = (v.match(/[?&]oe=([0-9a-f]+)/i) || [])[1]; return (oe ? parseInt(oe, 16) * 1000 : t + 36e5) > Date.now() + 6e4; })); // oe = 인스타 주소의 만료 시각
  const igNow = code => { const s = igSaved(), items = s.m[code]; return igAlive(items, s.t) ? { found: true, items } : null; };
  async function igWarm() {
    if (!localStorage.accessCode || document.hidden || Date.now() - igSaved().t < 18e5) return;
    try {
      const u = new URL(window.CONFIG.API_URL); u.searchParams.set('code', localStorage.accessCode); u.searchParams.set('action', 'igAll');
      const j = await (await fetch(u, { priority: 'low' })).json(); if (!j.media) return;
      igStore = { t: Date.now(), m: j.media }; try { localStorage['c:ig'] = JSON.stringify(igStore); } catch {}
    } catch (e) { console.warn('인스타 주소 미리 받기 실패: ' + e.message); }
  }
  addEventListener('load', () => { setTimeout(igWarm, 6000); setInterval(igWarm, 6e5); }); // 첫 화면 조회가 끝난 뒤에
  const igOwn = code => { if (igSaved().m[code]) return true; try { const d = JSON.parse(localStorage['c:content'] || '{}'); return ['hongzz', 'global', 'figo', 'arskin'].some(k => (d[k] || []).some(r => String(r[2]).includes('/' + code))); } catch { return false; } };
  function igFetch(code) {
    const hit = igGot.get(code); if (hit && Date.now() - hit.t < 18e5) return hit.p;
    const u = new URL(window.CONFIG.API_URL); Object.entries({ code: localStorage.accessCode || '', action: 'igMedia', media: code }).forEach(([k, v]) => u.searchParams.set(k, v));
    const p = fetch(u, { signal: AbortSignal.timeout(15000) }).then(r => r.json()).then(j => { if (j.error) throw new Error(j.error); return j; });
    igGot.set(code, { t: Date.now(), p }); p.catch(() => igGot.delete(code)); return p;
  }
  // hold: 마우스를 올렸을 때 숨긴 채 미리 준비 → 열 때 box.go() 로 재생
  function igView(url, embedSrc, hold = false) {
    const node = (tag, cls, props) => Object.assign(document.createElement(tag), { className: cls || '' }, props);
    const box = node('div', 'ig-view'), wait = node('div', 'ig-wait', { textContent: '불러오는 중…' }), frame = node('iframe', '', { src: embedSrc, title: 'Instagram 게시물', allowFullscreen: true, allow: 'autoplay; encrypted-media; picture-in-picture; clipboard-write' });
    wait.setAttribute('role', 'status');
    const code = (String(url).match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reels?|tv)\/([\w-]+)/i) || [])[1];
    const ready = igNow(code), own = !!ready || igOwn(code); if (!ready) box.append(own ? wait : frame);
    box.go = () => { hold = false; if (box.querySelectorAll('.ig-item').length === 1) box.querySelector('video')?.play().catch(() => {}); };
    const blocked = item => { // 음원 저작권 등으로 영상 주소를 받을 수 없는 글: 썸네일 + 원본 링크
      const d = node('div', 'ig-item ig-blocked'), t = node('div', 'ig-note', { textContent: '여기서는 재생할 수 없는 게시물이에요.' });
      if (item.thumb) { const im = node('img', '', { alt: '게시물 썸네일', referrerPolicy: 'no-referrer', src: item.thumb }); im.onerror = () => im.remove(); d.append(im); }
      t.append(node('a', '', { href: url, target: '_blank', rel: 'noopener', textContent: '인스타그램에서 열기 ↗' })); d.append(t); return d;
    };
    const media = (item, only, saved) => {
      if (!item.url) return blocked(item);
      const d = node('div', 'ig-item'), m = item.video
        ? node('video', '', { controls: true, playsInline: true, autoplay: only && !hold, preload: 'auto', poster: item.thumb || '' })
        : node('img', '', { alt: '게시물 사진', referrerPolicy: 'no-referrer' });
      m.onerror = () => { if (saved) { delete igSaved().m[code]; box.replaceChildren(wait); load(); } else d.replaceWith(blocked(item)); }; m.src = item.url; d.append(m); return d;
    };
    const show = (j, saved) => {
      const list = node('div', 'ig-list'), n = j.items.length; list.append(...j.items.map(x => media(x, n === 1, saved)));
      box.replaceChildren(list);
      if (n > 1) { list.tabIndex = 0; list.setAttribute('aria-label', `사진·영상 ${n}개, 옆으로 넘기기`); box.append(node('div', 'ig-count', { textContent: `${n}개 · 옆으로 넘기기` })); }
    };
    async function load() {
      try {
        const j = await igFetch(code);
        if (!box.isConnected) return;
        if (j.found && j.items?.length) return show(j);
      } catch (e) { console.warn('인스타 게시물 조회 실패: ' + e.message); }
      if (own) box.replaceChildren(frame);
    }
    if (ready) show(ready, true); else load();
    return box;
  }
  // 스크롤하면 위쪽 버튼 뒤에 불투명한 띠를 깐다(ui-kit.css --dock): 버튼이 내용 위에 겹쳐 떠 있지 않게
  const onScroll = () => document.documentElement.classList.toggle('scrolled', scrollY > 4);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  window.UiKit = { focusScope, enhance, editableCells, keepEditing, shrinkImage, toB64, igView };
})();
