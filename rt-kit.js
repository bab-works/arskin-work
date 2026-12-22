// 실시간 반영(공통 모듈): 누가 저장하면 Apps Script가 Supabase Realtime으로 "어느 영역이 바뀌었는지" 신호만 보내고,
// 열려 있는 화면은 rtOn(handler)로 받아 그 부분만 다시 불러온다. 데이터는 시트에 그대로 있고 신호에는 내용이 없다.
// 설정: config.js 의 SUPABASE_URL·SUPABASE_ANON(공개 키). 비어 있으면 아무것도 하지 않음(기존 폴링만).
// sbRows(who, from, to): 일간보고·공용 캘린더 행을 Supabase 읽기 사본에서 바로 읽는다(접속 코드로 받은 세션 토큰).
//   준비가 안 됐거나(비밀 키 미설정 등) 실패하면 오류를 던지고, 화면은 기존처럼 Apps Script로 읽는다.
(() => {
  const hs = new Set();
  window.RT_CID = Math.random().toString(36).slice(2, 10); // 이 창에서 보낸 저장은 신호가 되돌아와도 무시
  window.rtOn = f => hs.add(f);
  const C = window.CONFIG || {};
  if (!C.SUPABASE_URL || !C.SUPABASE_ANON) { window.sbRows = () => Promise.reject(new Error('Supabase 꺼짐')); return; }
  let off = false, tokP = null, sbReady, sbFail; const ready = new Promise((ok, no) => { sbReady = ok; sbFail = no; }); ready.catch(() => {});
  const TK = 'sbTok';
  // 토큰은 화면을 기다리게 하지 않는다: 없거나 만료면 뒤에서 받아 두고 이번 읽기는 Apps Script로(다음부터 Supabase)
  const fresh = () => { const code = localStorage.accessCode || ''; try { const t = JSON.parse(localStorage[TK] || 'null'); if (t && t.code === code && Date.parse(t.exp) > Date.now()) return t.tok; } catch (e) {} return ''; };
  const fetchTok = () => { tokP = tokP || window.apiPost({ action: 'sbSession' }).then(j => { if (j.off || !j.token) { off = true; return; } localStorage[TK] = JSON.stringify({ tok: j.token, exp: j.expires, code: localStorage.accessCode || '' }); }).catch(() => { off = true; }).finally(() => { tokP = null; }); };
  window.sbRows = async (who, from, to) => {
    if (off) throw new Error('Supabase 꺼짐');
    const tok = fresh(); if (!tok) { fetchTok(); throw new Error('토큰 준비 중'); }
    const { data, error } = await (await ready).rpc('arskin_rows', { tok, p_who: who, p_from: from, p_to: to });
    if (error) { if (/session expired/.test(error.message)) { localStorage.removeItem(TK); fetchTok(); } throw new Error(error.message); }
    return data || [];
  };
  window.sbSnap = async key => { // 콘텐츠 스튜디오 묶음(content·calendar). 아직 없으면 오류 → 기존 경로
    if (off) throw new Error('Supabase 꺼짐');
    const tok = fresh(); if (!tok) { fetchTok(); throw new Error('토큰 준비 중'); }
    const { data, error } = await (await ready).rpc('arskin_snap', { tok, p_key: key });
    if (error) { if (/session expired/.test(error.message)) { localStorage.removeItem(TK); fetchTok(); } throw new Error(error.message); }
    if (!data) throw new Error('아직 옮겨지지 않음'); return data;
  };
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js'; s.async = true;
  s.onload = () => {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON, { auth: { persistSession: false } }); sbReady(sb);
    sb.channel('arskin').on('broadcast', { event: 'change' }, ({ payload: p }) => {
      if (!p || p.cid === window.RT_CID) return;
      hs.forEach(f => { try { f(p); } catch (e) {} });
      dispatchEvent(new CustomEvent('arskin:change', { detail: p }));
    }).subscribe();
  };
  s.onerror = () => { off = true; sbFail(new Error('Supabase 라이브러리를 못 불러옴')); };
  document.head.append(s);
})();
