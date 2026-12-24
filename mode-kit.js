// 관리자 모드 ↔ 보기 모드(관리자에게만 보이는 버튼 하나, 모든 화면 공통). 권한을 바꾸는 게 아니라 화면에서 편집 요소만 감춘다.
// 새 화면: 편집 가능 여부는 ModeKit.ed(원래 값) 으로 감싸거나, 버튼·양식에 data-edit 를 붙이면 보기 모드에서 숨는다. 숨길 목록은 ui-kit.css 의 .view-mode
(() => {
  const root = document.documentElement, KEY = 'viewMode', btn = document.getElementById('modeBtn');
  let admin = false, on = false;
  try { on = localStorage[KEY] === '1'; } catch {}
  const isView = () => admin && on;
  const ICON = { edit: '<path d="M4 13.5V16h2.5L15 7.5 12.5 5z"/><path d="M11 6.5L13.5 9"/>', view: '<path d="M2.5 10S5.2 5 10 5s7.5 5 7.5 5-2.7 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>' };
  function paint() {
    const v = isView(); root.classList.toggle('view-mode', v);
    const ch = document.getElementById('contentHub'); ch?.toggleAttribute('data-view-mode', v); ch?.toggleAttribute('data-admin', admin); // 콘텐츠 스튜디오는 shadow DOM 이라 표시를 따로 넘김
    btn.hidden = !admin; btn.classList.toggle('on', v); btn.setAttribute('aria-pressed', v);
    btn.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${v ? ICON.view : ICON.edit}</svg><span>${v ? '보기 모드' : '관리자 모드'}</span>`;
    btn.setAttribute('aria-label', '보기 모드'); btn.title = v ? '누르면 관리자 모드(편집)로' : '누르면 보기 모드(편집 숨김)로';
  }
  const tell = () => window.dispatchEvent(new Event('modechange'));
  window.ModeKit = {
    get view() { return isView(); },
    ed: can => !!can && !isView(),
    setAdmin(v) { const was = isView(); admin = !!v; paint(); if (was !== isView()) queueMicrotask(tell); },
  };
  btn.onclick = () => {
    document.activeElement?.blur?.(); // 고치던 칸은 먼저 저장
    on = !on; try { localStorage[KEY] = on ? '1' : '0'; } catch {}
    paint(); tell(); btn.focus({ preventScroll: true });
    window.toast?.(on ? '보기 모드예요. 편집 버튼을 숨겼어요' : '관리자 모드예요. 바로 고칠 수 있어요');
  };
  // 잠긴 입력칸은 마우스(CSS)뿐 아니라 키보드로도 들어가지 못하게
  document.addEventListener('focusin', e => { if (isView() && e.target.closest('.main,.popover,.slide-panel') && getComputedStyle(e.target).pointerEvents === 'none') e.target.blur(); });
  paint();
})();
