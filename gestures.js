// 모바일 손동작: ① 좌상단 메뉴 버튼·왼쪽 가장자리 스와이프로 사이드바(서랍) 열고 닫기 ② 모든 화면 맨 위에서 아래로 당겨 새로고침
(() => {
  const root = document.documentElement, side = document.getElementById('sidebar'), dim = document.querySelector('.drawer-dim'), btn = document.getElementById('menuBtn');
  const mobile = () => matchMedia('(max-width:900px)').matches;
  const isOpen = () => root.classList.contains('drawer-open');
  const W = () => side.getBoundingClientRect().width || 300;

  // ── 서랍 ──
  let releaseDrawer = null;
  const drawer = (on, kb) => {
    on = !!on && mobile();
    if (on === isOpen()) return;
    root.classList.toggle('drawer-open', on); btn?.setAttribute('aria-expanded', on);
    if (on) {
      side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true');
      releaseDrawer = window.UiKit.focusScope(side, { onEscape: () => drawer(false), returnFocus: btn, background: [document.querySelector('.main'), document.querySelector('.bottomnav'), document.getElementById('meBtn'), document.getElementById('bellBtn'), btn], initialFocus: side.querySelector('.nav button.active') });
    } else {
      side.removeAttribute('role'); side.removeAttribute('aria-modal');
      releaseDrawer?.(); releaseDrawer = null;
    }
  };
  window.drawer = drawer;
  btn?.addEventListener('click', e => drawer(!isOpen(), e.detail === 0));
  dim?.addEventListener('click', () => drawer(false));
  side.querySelector('.drawer-close')?.addEventListener('click', () => drawer(false));
  side.addEventListener('click', e => { if (e.target.closest('[data-view],[data-help],.brand,[data-team],[data-dir],[data-content-view]')) drawer(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { drawer(false); btn?.focus(); } });
  addEventListener('resize', () => { if (!mobile() && isOpen()) drawer(false); });

  // 손가락을 따라 서랍이 움직임: 닫혀 있을 땐 왼쪽 가장자리(28px)에서 오른쪽으로, 열려 있을 땐 어디서든 왼쪽으로
  let sw = null; // { x0, y0, open, lock: null|'x'|'y', dx }
  const paint = p => { side.style.transform = `translateX(${(p - 1) * 104}%)`; side.style.setProperty('--dimA', (p * .38).toFixed(3)); };
  const clear = () => { side.style.transform = ''; side.style.removeProperty('--dimA'); root.classList.remove('drawer-drag'); };
  document.addEventListener('touchstart', e => {
    sw = null; if (!mobile() || root.classList.contains('gated') || e.touches.length !== 1 || document.querySelector('dialog[open],.slide-panel')) return;
    const t = e.touches[0], open = isOpen();
    if (!open && t.clientX > 28) return;
    sw = { x0: t.clientX, y0: t.clientY, open, lock: null, dx: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) { sw = null; clear(); root.classList.remove('drawer-peek'); return; }
    if (!sw) return; const t = e.touches[0], dx = t.clientX - sw.x0, dy = t.clientY - sw.y0;
    if (!sw.lock) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; sw.lock = Math.abs(dx) > Math.abs(dy) * 1.2 && (sw.open ? dx < 0 : dx > 0) ? 'x' : 'y'; if (sw.lock === 'x') root.classList.add('drawer-drag'); }
    if (sw.lock !== 'x') { sw = null; return; }
    if (e.cancelable) e.preventDefault(); sw.dx = dx;
    const w = W(), p = sw.open ? 1 + Math.min(0, dx) / w : Math.min(1, Math.max(0, dx) / w);
    if (!sw.open && p > 0) root.classList.add('drawer-peek'); paint(p);
  }, { passive: false });
  const end = () => {
    if (!sw || sw.lock !== 'x') { sw = null; return; }
    const w = W(), on = sw.open ? sw.dx > -w * 0.3 : sw.dx > w * 0.3; sw = null;
    root.classList.remove('drawer-drag', 'drawer-peek'); requestAnimationFrame(() => { clear(); drawer(on); });
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', () => { sw = null; clear(); root.classList.remove('drawer-peek'); });

  // ── 오른쪽 슬라이드 패널: 오른쪽으로 쓸어 밀어 닫기 ──
  let sp = null; // { sheet, x0, y0, dx, lock: null|'x'|'y' }
  document.addEventListener('touchstart', e => {
    if (sp) spEnd();
    if (!mobile() || e.touches.length !== 1) return;
    const sheet = e.target.closest?.('.slide-panel')?.querySelector('.sp-sheet'); if (!sheet) return;
    const t = e.touches[0]; sp = { sheet, x0: t.clientX, y0: t.clientY, dx: 0, lock: null };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) { if (sp) sp.dx = 0; spEnd(); return; }
    if (!sp) return; const t = e.touches[0], dx = t.clientX - sp.x0, dy = t.clientY - sp.y0;
    if (!sp.lock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      sp.lock = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      if (sp.lock === 'x') sp.sheet.style.transition = 'none';
    }
    if (sp.lock !== 'x') { sp = null; return; }
    if (e.cancelable) e.preventDefault();
    sp.dx = Math.max(0, dx);
    const w = sp.sheet.getBoundingClientRect().width || 320;
    sp.sheet.style.transform = `translateX(${sp.dx}px)`;
    sp.sheet.style.opacity = String(Math.max(.35, 1 - sp.dx / w * .6));
  }, { passive: false });
  const spEnd = () => {
    if (!sp) return; const { sheet, dx } = sp; sp = null;
    const w = sheet.getBoundingClientRect().width || 320;
    sheet.style.transition = '';
    if (dx > w * 0.3) { sheet.style.transform = 'translateX(100%)'; sheet.style.opacity = '0'; sheet.closest('.slide-panel')?.querySelector('.sp-x')?.click(); }
    else { sheet.style.transform = ''; sheet.style.opacity = ''; }
  };
  document.addEventListener('touchend', spEnd); document.addEventListener('touchcancel', () => { if (sp) sp.dx = 0; spEnd(); });

  // ── 가상 키보드가 올라오면 하단 탭을 비켜준다 (체크박스·라디오·슬라이더는 키보드가 아니므로 제외) ──
  const typable = el => !!(el && el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=reset]),textarea,select,[contenteditable]:not([contenteditable=false])'));
  const activeInput = () => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a; };
  // 화면 키보드가 실제로 올라와 보이는 영역이 줄었을 때만 숨김: 아이패드에 블루투스 키보드를 쓰면 화면 키보드가 없으니 탭을 그대로 둔다
  const vv = window.visualViewport, kbUp = () => !vv || vv.height < innerHeight * 0.8;
  const kbCheck = () => root.classList.toggle('kb-open', mobile() && typable(activeInput()) && kbUp());
  document.addEventListener('focusin', e => { if (mobile() && e.composedPath().some(typable)) setTimeout(kbCheck, 350); });
  document.addEventListener('focusout', e => {
    if (!e.composedPath().some(typable)) return;
    setTimeout(() => { if (!typable(activeInput())) root.classList.remove('kb-open'); if (vv) vvFix(); }, 0);
  });
  addEventListener('resize', () => { if (!mobile()) root.classList.remove('kb-open'); });
  vv?.addEventListener('resize', kbCheck);
  // iOS 26: 키보드나 선택 창이 닫힌 뒤에도 visualViewport.offsetTop 이 0으로 돌아오지 않아 위·아래 고정 버튼이 화면 가운데로 떠 보인다. 남은 값만큼 되돌린다(정상이면 0이라 아무 일도 없음)
  const vvFix = () => { const y = mobile() && vv.scale < 1.01 && !root.classList.contains('kb-open') ? Math.round(vv.offsetTop) : 0; root.classList.toggle('vv-off', y > 0); root.style.setProperty('--vvy', y + 'px'); };
  ['resize', 'scroll'].forEach(t => vv?.addEventListener(t, vvFix)); if (vv) addEventListener('scroll', vvFix, { passive: true });

  // ── 아이패드·아이폰 더블탭 확대 막기: iPadOS Safari는 touch-action:manipulation 이 있어도 빠른 두 번째 탭에 확대하는 경우가 있다.
  // 두 번째 탭의 기본 동작(확대)만 막고 클릭은 그대로 보낸다. 입력칸(단어 선택)·사진 보기(두 번 눌러 확대)·두 손가락 확대는 그대로
  const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let lastTap = 0, t0 = null;
  if (iOS) document.addEventListener('touchstart', e => { t0 = e.touches.length === 1 ? e.touches[0] : null; t0 &&= { x: t0.clientX, y: t0.clientY }; }, { passive: true });
  if (iOS) document.addEventListener('touchend', e => {
    const c = e.changedTouches[0];
    if (e.touches.length || !t0 || Math.hypot(c.clientX - t0.x, c.clientY - t0.y) > 10) { lastTap = 0; return; } // 스크롤·여러 손가락은 탭이 아님
    const t = e.target, quick = e.timeStamp - lastTap < 350; lastTap = e.timeStamp;
    if (!quick || !e.cancelable || !(t instanceof Element) || t.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),.iv')) return;
    e.preventDefault(); t.click();
  }, { passive: false });

  // ── 당겨서 새로고침 ──
  const ind = document.createElement('div'); ind.className = 'ptr'; ind.setAttribute('role', 'status'); ind.setAttribute('aria-live', 'polite');
  ind.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg><span class="sr-only"></span>';
  document.body.append(ind);
  const say = t => { ind.querySelector('span').textContent = t; };
  const GO = 72; let pl = null, busy = false;
  const blocked = e => {
    if (busy || isOpen() || window.scrollY > 0 || e.touches.length !== 1 || root.classList.contains('gated') || document.querySelector('dialog[open],.slide-panel,.bell-pop,.popover:not(.hidden),.mm-float:not([hidden])')) return true;
    for (const n of e.composedPath()) {
      if (!(n instanceof Element)) continue; if (n === document.body) break;
      if (n.matches('input,textarea,select,[contenteditable]:not([contenteditable=false]),.sidebar,.sp-sheet,.tr-wrap,.xs-wrap')) return true;
      if (n.scrollTop > 0) return true; // 안쪽 목록이 스크롤된 상태면 그 목록부터 올라가게
      const ta = getComputedStyle(n).touchAction; if (ta === 'none' || ta === 'pan-x') return true; // 끌어서 옮기는 손잡이
    }
    return false;
  };
  document.addEventListener('touchstart', e => { pl = null; if (sw || blocked(e)) return; pl = { y0: e.touches[0].clientY, x0: e.touches[0].clientX, d: 0, on: false }; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (e.touches.length !== 1) { pl = null; root.classList.remove('ptr-pull'); ind.style.transform = ''; ind.style.opacity = ''; return; }
    if (!pl || (sw && sw.lock === 'x')) return; const t = e.touches[0], dy = t.clientY - pl.y0, dx = t.clientX - pl.x0;
    if (!pl.on) { if (dy < 8) { if (dy < -4 || Math.abs(dx) > 10) pl = null; return; } if (Math.abs(dx) > dy || window.scrollY > 0) { pl = null; return; } pl.on = true; root.classList.add('ptr-pull'); }
    if (e.cancelable) e.preventDefault();
    pl.d = Math.max(0, dy); const d = Math.min(GO * 1.6, pl.d * 0.55), r = Math.min(1, d / GO);
    ind.style.transform = `translate(-50%, ${d}px) rotate(${r * 300}deg)`; ind.style.opacity = Math.min(1, r * 1.4); ind.classList.toggle('ready', r >= 1);
  }, { passive: false });
  const stop = async () => {
    if (!pl || !pl.on) { pl = null; return; }
    const go = Math.min(GO * 1.6, pl.d * 0.55) >= GO; pl = null; root.classList.remove('ptr-pull'); ind.classList.remove('ready');
    if (!go) { ind.style.transform = ''; ind.style.opacity = ''; return; }
    busy = true; ind.classList.add('spin'); ind.style.transform = `translate(-50%, ${GO * 0.8}px)`; ind.style.opacity = 1; say('새로고침 중');
    const t0 = Date.now();
    let failure = '';
    try { if (!window.appRefresh) throw new Error('새로고침을 준비하고 있습니다. 다시 시도해 주세요'); await Promise.race([window.appRefresh(), new Promise((_, reject) => setTimeout(() => reject(new Error('연결이 지연됩니다. 다시 시도해 주세요')), 15000))]); } catch (e) { failure = e.message || '연결을 확인하고 다시 시도해 주세요'; }
    await new Promise(r => setTimeout(r, Math.max(0, 500 - (Date.now() - t0)))); // 너무 빨리 사라지면 됐는지 모름
    say(failure || '새로고침 완료'); if (failure) window.toast?.err?.(failure); ind.classList.remove('spin'); ind.style.transform = ''; ind.style.opacity = ''; busy = false;
  };
  document.addEventListener('touchend', stop); document.addEventListener('touchcancel', stop);
})();
