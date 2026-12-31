// 공통 저장 요청(모든 화면이 함께 씀): 다른 저장과 겹쳐 서버가 「잠시 밀렸어요」(잠금 대기 초과 → 아직 아무것도 쓰지 않음)라고 답하면
// 조금 기다렸다가 자동으로 다시 보낸다. net: 네트워크 오류 재시도 횟수(같은 id로 덮어써 중복이 생기지 않는 저장만 켤 것)
(() => {
  const BUSY = /잠시 밀렸/, NET = /Failed to fetch|NetworkError|Load failed/i;
  const wait = n => new Promise(r => setTimeout(r, 1200 * (n + 1) + Math.random() * 600));
  // 반복 조회: 앞 요청이 끝나야 다음을 보낸다(겹침 없음). 실패하거나 15초 넘게 걸리면 간격을 두 배로(최대 5분), 정상이면 원래 간격
  window.poll = (fn, ms) => { let gap = ms; const run = async () => { const t = Date.now(); let ok; try { ok = (await Promise.race([fn(), new Promise(r => setTimeout(r, 9e4, false))])) !== false; } catch { ok = false; } gap = ok && Date.now() - t < 15000 ? ms : Math.min(gap * 2, 3e5); setTimeout(run, gap); }; setTimeout(run, ms); };
  window.apiPost = async (body, opt = {}) => {
    for (let n = 0; ; n++) {
      let j;
      try { j = await (await fetch(window.CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ code: localStorage.accessCode || '', cid: window.RT_CID || '', ...body }) })).json(); }
      catch (e) { if (n < (opt.net || 0) && NET.test(e.message)) { await wait(n); continue; } throw e; }
      if (j && j.error && BUSY.test(j.error) && n < 3) { await wait(n); continue; }
      if (j && j.error) throw new Error(j.error);
      return j;
    }
  };
})();
