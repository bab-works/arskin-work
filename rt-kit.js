// 실시간 반영(공통 모듈): 누가 저장하면 Apps Script가 Supabase Realtime으로 "어느 영역이 바뀌었는지" 신호만 보내고,
// 열려 있는 화면은 rtOn(handler)로 받아 그 부분만 다시 불러온다. 데이터는 시트에 그대로 있고 신호에는 내용이 없다.
// 설정: config.js 의 SUPABASE_URL·SUPABASE_ANON(공개 키). 비어 있으면 아무것도 하지 않음(기존 폴링만).
(() => {
  const hs = new Set();
  window.RT_CID = Math.random().toString(36).slice(2, 10); // 이 창에서 보낸 저장은 신호가 되돌아와도 무시
  window.rtOn = f => hs.add(f);
  const C = window.CONFIG || {};
  if (!C.SUPABASE_URL || !C.SUPABASE_ANON) return;
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js'; s.async = true;
  s.onload = () => {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON, { auth: { persistSession: false } });
    sb.channel('arskin').on('broadcast', { event: 'change' }, ({ payload: p }) => {
      if (!p || p.cid === window.RT_CID) return;
      hs.forEach(f => { try { f(p); } catch (e) {} });
      dispatchEvent(new CustomEvent('arskin:change', { detail: p }));
    }).subscribe();
  };
  document.head.append(s);
})();
