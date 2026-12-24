// 로그인: 구글 계정으로 로그인 → 처음이면 가입 신청(이름·연락처·생년월일·팀) → 관리자 승인 후 사용. 접속 코드 로그인도 그대로
// 관리자: 새 가입 신청이 있으면 화면 가운데 큰 알림으로 바로 승인·거절
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const post = async body => { const j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify(body) })).json(); if (j.error) throw new Error(j.error); return j; };
  const gsi = () => window.google?.accounts?.id ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = no; document.head.append(s); });
  let cfg = null, token = '';

  function show(message) {
    if (document.querySelector('.lg-wrap')) return;
    const w = document.createElement('div'); w.className = 'lg-wrap'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'lgTitle');
    w.innerHTML = `<div class="lg-logo-fill" role="img" aria-label="Arskin"></div><div class="lg-card"><h1 id="lgTitle" class="sr-only">아르스킨 대시보드 로그인</h1><div class="lg-body">${window.SKEL ? window.SKEL(2) : ''}</div></div>`;
    document.documentElement.classList.add('gated'); document.documentElement.classList.remove('entering'); // 로그인 전에는 대시보드를 그리지 않음
    document.body.append(w); requestAnimationFrame(() => w.classList.add('open'));
    const body = w.querySelector('.lg-body');
    const home = async (note) => {
      body.innerHTML = `${note || message ? `<p class="lg-msg">${esc(note || message)}</p>` : ''}<div class="lg-google"></div>
        <button type="button" class="lg-code-btn">접속 코드로 로그인</button>
        <form class="lg-code" hidden><input type="password" autocomplete="current-password" aria-label="접속 코드" placeholder="팀에서 받은 접속 코드" required><button class="primary">들어가기</button></form>`;
      const f = body.querySelector('.lg-code'), cb = body.querySelector('.lg-code-btn');
      cb.onclick = () => { f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); };
      f.onsubmit = async e => { // 서버에서 코드가 맞는지 먼저 확인: 틀리거나 접속 오류면 흔들고 그대로 머무름
        e.preventDefault(); const inp = f.querySelector('input'), b = f.querySelector('button'), code = inp.value.trim(); b.disabled = true; b.textContent = '확인 중…';
        let err = '';
        try { const u = new URL(window.CONFIG.API_URL); u.searchParams.set('action', 'ping'); u.searchParams.set('code', code); const j = await (await fetch(u)).json(); if (j.error) err = j.error === 'unauthorized' ? '접속 코드가 맞지 않아요' : j.error; }
        catch { err = '접속에 실패했어요. 잠시 후 다시 시도해 주세요'; }
        if (err) { b.disabled = false; b.textContent = '들어가기'; inp.select(); return fail(err); }
        enter(code);
      };
      try { cfg = cfg || await post({ action: 'gauth', op: 'config' }); } catch { cfg = { clientId: '' }; }
      const g = body.querySelector('.lg-google');
      if (!cfg.clientId) { g.remove(); f.hidden = false; cb.remove(); return; }
      try { await gsi(); google.accounts.id.initialize({ client_id: cfg.clientId, callback: r => login(r.credential) }); google.accounts.id.renderButton(g, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'ko', width: 280 }); }
      catch { g.innerHTML = '<p class="muted">구글 로그인을 불러오지 못했어요. 접속 코드로 들어가 주세요.</p>'; }
    };
    const login = async cred => {
      token = cred; body.innerHTML = '<p class="muted">확인하는 중…</p>';
      try {
        const j = await post({ action: 'gauth', op: 'login', idToken: token });
        if (j.status === 'ok') return enter(j.code);
        if (j.status === 'pending') return done('가입 신청이 접수돼 있어요. 관리자가 승인하면 같은 구글 계정으로 다시 로그인해 주세요.');
        if (j.status === 'blocked') return home('퇴사 처리된 계정이라 로그인할 수 없어요. 관리자에게 문의해 주세요.');
        if (j.status === 'rejected') return home('가입 신청이 승인되지 않았어요. 관리자에게 문의해 주세요.');
        choose(j);
      } catch (e) { await home(); fail(/fetch|network/i.test(e.message) ? '접속에 실패했어요. 잠시 후 다시 시도해 주세요' : e.message); }
    };
    // 처음 보는 구글 계정: ① 접속 코드 계정에 연결  ② 새로 가입 신청 — 같은 크기 버튼 두 개
    const choose = j => {
      body.innerHTML = `<p class="lg-msg">이 구글 계정은 아직 등록되지 않았어요</p><p class="muted lg-mail">${esc(j.email)}</p>
        <button type="button" class="lg-code-btn lg-pick" data-k="link">기존 접속 코드에 구글 연결</button>
        <button type="button" class="lg-code-btn lg-pick" data-k="new">처음이에요 · 가입 신청</button>
        <button type="button" class="lg-back">처음으로</button>`;
      body.querySelector('[data-k=link]').onclick = () => {
        body.innerHTML = `<p class="lg-msg">지금 쓰는 접속 코드를 넣으면 이 구글 계정이 연결돼요. 다음부터는 구글로 바로 로그인해요.</p><p class="muted lg-mail">${esc(j.email)}</p>
          <form class="lg-code lg-link"><input type="password" autocomplete="current-password" aria-label="기존 접속 코드" placeholder="기존 접속 코드" required><button class="primary">연결</button></form>
          <button type="button" class="lg-back">이전으로</button>`;
        const lf = body.querySelector('.lg-link'), inp = lf.querySelector('input'); inp.focus();
        body.querySelector('.lg-back').onclick = () => choose(j);
        lf.onsubmit = async e => { e.preventDefault(); const b = lf.querySelector('button'); b.disabled = true; b.textContent = '연결 중…';
          try { const r = await post({ action: 'gauth', op: 'link', idToken: token, code: inp.value.trim() }); enter(r.code); }
          catch (err) { b.disabled = false; b.textContent = '연결'; inp.select(); fail(/unauthorized|코드/.test(err.message) ? '접속 코드가 맞지 않아요' : err.message); } };
      };
      body.querySelector('[data-k=new]').onclick = () => signup(j);
      body.querySelector('.lg-back').onclick = () => home();
    };
    const signup = j => {
      body.innerHTML = `<p class="lg-msg">처음 오셨네요. 정보를 적어 신청하면 관리자가 승인해요.</p><p class="muted lg-mail">${esc(j.email)}</p>
        <form class="lg-form"><label>본명 (한글) <small>(별칭은 가입 후 홈에서 직접 정해요)</small><input name="name" required maxlength="20" value="${/^[가-힣]{2,10}$/.test(String(j.name || '').replace(/\s/g, '')) ? esc(String(j.name).replace(/\s/g, '')) : ''}" pattern="\s*[가-힣]{2,10}\s*" title="한글 본명을 적어 주세요 (예: 홍길동)" autocomplete="off" placeholder="예: 홍길동"></label>
        <label>연락처<input name="phone" required inputmode="tel" placeholder="010-0000-0000" maxlength="13" autocomplete="tel"></label>
        <label>생년월일<input name="birth" type="date" required max="${new Date().toISOString().slice(0, 10)}"></label>
        <label>입사일<input name="hired" type="date" required></label>
        <fieldset><legend>팀</legend><div class="lg-teams">${(cfg.teams || []).map(t => `<label><input type="radio" name="team" value="${esc(t)}" required><span>${esc(t)}</span></label>`).join('')}</div></fieldset>
        <button class="primary">가입 신청</button><button type="button" class="lg-back">처음으로</button></form>
`;
      const f = body.querySelector('.lg-form'); f.name.focus();
      f.phone.oninput = () => { const d = f.phone.value.replace(/\D/g, '').slice(0, 11); f.phone.value = d.length > 7 ? `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d; };
      body.querySelector('.lg-back').onclick = () => choose(j);
      f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('.primary'); b.disabled = true; b.textContent = '신청 중…';
        try { await post({ action: 'gauth', op: 'signup', idToken: token, name: f.name.value, phone: f.phone.value, birth: f.birth.value, hired: f.hired.value, team: f.team.value }); done('신청했어요! 관리자가 승인하면 같은 구글 계정으로 로그인해 주세요.'); }
        catch (err) { window.toast?.(err.message); b.disabled = false; b.textContent = '가입 신청'; } };
    };
    // 틀림·오류: 카드가 좌우로 흔들리고 빨간 안내. 맞으면 로고만 남긴 채 다음 화면 데이터가 준비될 때까지 대기
    const fail = msg => { const c = w.querySelector('.lg-card'); c.classList.remove('lg-shake'); void c.offsetWidth; c.classList.add('lg-shake'); navigator.vibrate?.(120);
      let m = body.querySelector('.lg-err'); if (!m) { m = document.createElement('p'); m.className = 'lg-err'; m.setAttribute('role', 'alert'); body.prepend(m); } m.textContent = msg; };
    const enter = code => { localStorage.accessCode = code; try { sessionStorage.lgIn = '1'; } catch {} w.classList.add('lg-leaving'); setTimeout(() => location.reload(), 250); };
    const done = msg => { body.innerHTML = `<div class="lg-done" aria-hidden="true">✓</div><p class="lg-msg">${esc(msg)}</p><button type="button" class="lg-back">처음으로</button>`; body.querySelector('.lg-back').onclick = () => home(); };
    home();
  }

  /* ---------- 관리자: 가입 신청 큰 알림 ---------- */
  const A = { list: [], seen: new Set(JSON.parse(sessionStorage.signupSeen || '[]')), timer: 0 };
  const api = body => post({ code: localStorage.accessCode || '', action: 'signups', ...body });
  async function check() {
    try { const j = await api({ op: 'list' }); A.list = j.signups || []; A.cid = j.clientId; paintBadge(); if (A.list.some(x => !A.seen.has(x.id))) alertBox(); } catch {}
  }
  function paintBadge() { document.querySelectorAll('.su-count').forEach(e => { e.textContent = A.list.length ? A.list.length + '건' : '없음'; }); }
  function alertBox() {
    document.querySelector('.su-wrap')?.remove(); if (!A.list.length) return;
    const w = document.createElement('div'); w.className = 'su-wrap'; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'suTitle');
    const teams = ['상담', '코디', '간호', '피부', '마케팅', '기타'];
    w.innerHTML = `<div class="su-card"><p class="su-kicker">새 가입 신청</p><h2 id="suTitle">${A.list.length}명이 승인을 기다려요</h2>
      <ul class="su-list">${A.list.map(x => `<li data-id="${esc(x.id)}"><div class="su-who"><span class="su-names"><input class="su-name" value="${esc(x.name)}" aria-label="본명" maxlength="20"></span><span>${esc(x.phone)} · 생일 ${esc(x.birth)} · 입사 ${esc(x.hired || '-')}</span><small>${esc(x.email)} · ${esc(x.at)}</small></div>
        <select aria-label="${esc(x.name)} 팀">${teams.map(t => `<option${t === x.team ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <div class="su-acts"><button type="button" class="su-no">거절</button><button type="button" class="primary su-ok">승인</button></div></li>`).join('')}</ul>
      <button type="button" class="su-later">나중에</button></div>`;
    document.body.append(w); requestAnimationFrame(() => w.classList.add('open'));
    const close = () => { A.list.forEach(x => A.seen.add(x.id)); sessionStorage.signupSeen = JSON.stringify([...A.seen]); w.classList.remove('open'); setTimeout(() => w.remove(), 250); };
    w.querySelector('.su-later').onclick = close; w.onkeydown = e => { if (e.key === 'Escape') close(); };
    w.querySelector('.su-ok')?.focus();
    w.querySelectorAll('.su-list li').forEach(li => li.querySelectorAll('button').forEach(b => b.onclick = async () => {
      const ok = b.classList.contains('su-ok'), x = A.list.find(y => y.id === li.dataset.id);
      if (!ok && !(await (window.ask?.(`${x.name} (${x.email})`, { title: '가입 신청을 거절할까요?', ok: '거절', danger: true }) ?? confirm('거절할까요?')))) return;
      li.classList.add('busy');
      try { const j = await api({ op: ok ? 'approve' : 'reject', id: x.id, team: li.querySelector('select').value, name: li.querySelector('.su-name').value.trim() }); A.list = j.signups || []; paintBadge();
        window.toast?.(ok ? `${x.name}님을 승인했어요. 이제 구글로 로그인할 수 있어요` : '거절했어요'); li.classList.add('gone'); setTimeout(() => { if (!A.list.length) close(); else alertBox(); }, 260); }
      catch (e) { li.classList.remove('busy'); window.toast?.(e.message); }
    }));
  }
  // 설정 화면: 구글 로그인 클라이언트 ID + 대기 중 신청 보기
  function settings(box) {
    const d = document.createElement('details'); d.className = 'sec fold'; d.dataset.fold = 'glogin';
    d.innerHTML = `<summary><h3>구글 로그인 · 가입 신청 <small class="sec-count su-count"></small></h3></summary>
      <p class="muted">직원이 구글 계정으로 로그인해 이름·연락처·생년월일·팀을 적어 신청하면, 관리자 화면에 큰 알림이 떠요. 승인하면 그 계정으로 바로 들어와요(기존 접속 코드도 그대로 써요).</p>
      <form class="hol-add su-cid"><input name="cid" placeholder="OAuth 클라이언트 ID (….apps.googleusercontent.com)" aria-label="구글 OAuth 클라이언트 ID" value="${esc(A.cid || '')}"><button class="primary">저장</button></form>
      <p class="muted su-guide">Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보 → OAuth 클라이언트 ID(웹 애플리케이션). 승인된 자바스크립트 원본에 <code>${esc(location.origin)}</code> 를 넣고 만든 ID를 여기에 붙여 넣으세요.</p>
      <button type="button" class="su-open">대기 중인 신청 보기</button>`;
    box.querySelector('.ver-line')?.before(d) ?? box.append(d);
    paintBadge();
    d.querySelector('.su-cid').onsubmit = async e => { e.preventDefault(); try { const j = await api({ op: 'clientId', clientId: e.target.cid.value }); A.cid = j.clientId; window.toast?.(j.clientId ? '구글 로그인을 켰어요' : '구글 로그인을 껐어요'); } catch (err) { window.toast?.(err.message); } };
    d.querySelector('.su-open').onclick = async () => { await check(); if (A.list.length) { A.seen.clear(); alertBox(); } else window.toast?.('대기 중인 신청이 없어요'); };
    return d;
  }
  function watch() { if (A.timer) return; check(); A.timer = setInterval(() => { if (!document.hidden && !window.ModeKit?.view) check(); }, 60000); }

  // 로그인한 뒤: 지금 계정에 구글 계정 연결 · 해제
  async function linkDialog() {
    const code = localStorage.accessCode || '', d = document.createElement('dialog'); d.className = 'code-dlg lk-dlg'; d.setAttribute('aria-labelledby', 'lkT');
    d.innerHTML = `<h2 id="lkT">구글 계정 연동</h2><p>지금 계정에 구글 계정을 연결하면, 다음부터 접속 코드 없이 구글로 로그인해요.</p><div class="lk-body"><p class="muted">불러오는 중…</p></div><div class="tr-acts"><span></span><button type="button" class="primary lk-close">닫기</button></div>`;
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('.lk-close').onclick = () => d.close();
    const body = d.querySelector('.lk-body');
    const paint = async j => {
      body.innerHTML = `<ul class="ob-list">${j.emails.map(e => `<li><div><b>${esc(e)}</b><span>연결됨</span></div><button type="button" class="ob-un" data-e="${esc(e)}">연결 해제</button></li>`).join('') || '<li class="muted">아직 연결된 구글 계정이 없어요</li>'}</ul><div class="lg-google lk-g"></div>`;
      body.querySelectorAll('[data-e]').forEach(b => b.onclick = async () => { try { paint(await post({ action: 'gauth', op: 'unlink', code, email: b.dataset.e })); window.toast?.('연결을 해제했어요'); } catch (e) { window.toast?.(e.message); } });
      if (!j.clientId) { body.querySelector('.lk-g').innerHTML = '<p class="muted">관리자가 아직 구글 로그인을 켜지 않았어요</p>'; return; }
      try { await gsi(); google.accounts.id.initialize({ client_id: j.clientId, callback: async r => { try { const x = await post({ action: 'gauth', op: 'link', idToken: r.credential, code }); window.toast?.(x.status === 'blocked' ? '차단된 구글 계정이에요' : `${x.email || '구글 계정'}을 연결했어요`); paint(await post({ action: 'gauth', op: 'mine', code })); } catch (e) { window.toast?.(e.message); } } });
        google.accounts.id.renderButton(body.querySelector('.lk-g'), { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', locale: 'ko', width: 280 }); } catch { body.querySelector('.lk-g').innerHTML = '<p class="muted">구글 로그인을 불러오지 못했어요</p>'; }
    };
    try { paint(await post({ action: 'gauth', op: 'mine', code })); } catch (e) { body.innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  }
  window.Login = { show, linkDialog };
  if (document.documentElement.classList.contains('gated')) show(); // 접속 코드가 없으면 서버 응답을 기다리지 않고 바로 시작 화면
  window.Signups = { watch, settings, check };
})();
