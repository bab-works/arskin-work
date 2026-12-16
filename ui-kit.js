// 공통 접근성 동작: 서랍·슬라이드 패널의 초점과 스크롤 표의 키보드 접근.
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
  window.UiKit = { focusScope, enhance, editableCells, keepEditing, shrinkImage, toB64 };
})();
