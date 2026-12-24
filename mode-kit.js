// 관리자 모드 ↔ 일반 유저 모드(관리자에게만 보이는 버튼 하나, 모든 화면 공통). 일반 유저 모드 = 관리자 권한이 없는 일반 마케터가 보는 화면 그대로: 자기 일은 고칠 수 있고 관리자 메뉴·기능만 없다.
// 로그인한 사람의 권한 값만 바꿔 끼우므로 새 화면은 따로 할 일이 없다. 관리자 기능은 state.admin·can()·canEdit() 으로, 서버가 admin 을 따로 주는 화면은 `&& !ModeKit.view` 로 감쌀 것. 서버 권한은 그대로다
(() => {
  const root = document.documentElement, KEY = 'viewMode', btn = document.getElementById('modeBtn');
  // 일반 마케터에게 없는 메뉴 = Code.gs denyFor_ 가 마케터에게 막는 것과 같게 둔다
  const USER_DENY = ['stock', 'overtime', 'overtime:dl', 'offsheet', 'offsheet:dl'];
  let admin = false, on = false, me = '';
  try { on = localStorage[KEY] === '1'; } catch {}
  const isView = () => admin && on;
  const ICON = { admin: '<path d="M10 2.5l6 2.2v4.6c0 3.8-2.5 6.7-6 8.2-3.5-1.5-6-4.4-6-8.2V4.7z"/><path d="M7.3 10l2 2 3.4-3.8"/>', user: '<circle cx="10" cy="7" r="3"/><path d="M4 16.5c.7-3 3-4.5 6-4.5s5.3 1.5 6 4.5"/>' };
  function paint() {
    const v = isView(); root.classList.toggle('has-mode', admin);
    document.getElementById('contentHub')?.toggleAttribute('data-admin', admin); // 콘텐츠 스튜디오(shadow DOM)도 버튼 자리를 비운다
    btn.hidden = !admin; btn.classList.toggle('on', v); btn.setAttribute('aria-pressed', v);
    btn.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${v ? ICON.user : ICON.admin}</svg><span>${v ? '일반 유저 모드' : '관리자 모드'}</span>`;
    btn.setAttribute('aria-label', '일반 유저 모드'); btn.title = v ? '누르면 관리자 모드로' : '누르면 일반 유저가 보는 화면으로';
  }
  window.ModeKit = {
    get view() { return isView(); },
    get me() { return me; },
    setAdmin(v, who) { admin = !!v; me = who || ''; paint(); },
    as: j => isView() ? { ...j, admin: false, offboard: false, leavePerms: undefined, inventory: { read: false, edit: false }, deny: USER_DENY, ro: [] } : j,
    // 연월차: 일반 유저는 남의 일정을 취소하거나 메모를 볼 수 없다(Code.gs hospitalLeaves_ 와 같게)
    leaveFeed: (j, me, who) => !isView() || !Array.isArray(j.leaves) ? j : { ...j, managerCancellation: false, approver: false, registerTargets: [], requests: (j.requests || []).filter(q => who(q.who) === who(me)),
      leaves: j.leaves.map(l => { if (who(l.who) === who(me)) return l; const { id, memo, ...o } = l; return o; }) },
  };
  btn.onclick = () => {
    document.activeElement?.blur?.(); // 고치던 칸은 먼저 저장
    on = !on; try { localStorage[KEY] = on ? '1' : '0'; } catch {}
    paint(); window.dispatchEvent(new Event('modechange')); btn.focus({ preventScroll: true });
    window.toast?.(on ? '일반 유저 모드예요. 관리자 메뉴와 기능이 빠진 화면이에요' : '관리자 모드예요');
  };
  paint();
})();
