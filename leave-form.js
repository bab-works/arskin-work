// 신청서 입력은 브라우저 메모리에만 보관. 일정 등록·서버 저장과 별개다.
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s.replace(/-/g, '. ') : '　　 .　 .　 ';
  function documentHtml(v) {
    return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>연차 신청서</title><style>
    @page{size:A4 portrait;margin:16mm}*{box-sizing:border-box}body{margin:0;background:#fff;color:#000;font:14px/1.6 "Malgun Gothic","Noto Sans CJK KR",sans-serif}
    main{width:100%;max-width:178mm;margin:auto}header{display:flex;align-items:center;justify-content:space-between;margin:10mm 0 9mm}h1{font-size:28px;letter-spacing:.15em;margin:0;text-align:center;flex:1}
    table{border-collapse:collapse;table-layout:fixed;width:100%}td,th{border:1px solid #111;padding:3mm;overflow-wrap:anywhere;font-weight:400;white-space:pre-wrap}
    .approval{width:73mm;font-size:12px;text-align:center}.approval td{height:16mm}.approval th{height:8mm}.approval .vertical{width:9mm}
    .fields th{width:22mm;text-align:center;background:#fafafa}.fields td{height:15mm}.fields .reason td{height:28mm}.fields .delegate td{height:24mm}
    .tail{border:1px solid #111;border-top:0;padding:12mm 5mm 10mm;text-align:center;min-height:88mm}.tail p{margin:0 0 9mm}.tail .signature{text-align:right;padding-right:5mm}.tail h2{font-size:22px;font-weight:500;margin:13mm 0 0}
    @media screen{body{padding:12px}main{min-width:0}header{gap:8px}h1{font-size:23px}.approval{width:43%}}
    @media print{main{max-width:none}header,.fields,.tail{break-inside:avoid}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
    </style></head><body><main><header><h1>연 차 신 청 서</h1><table class="approval" aria-label="결재"><tr><th rowspan="2" class="vertical">결<br>재</th><th>담 당</th><th>대 표</th></tr><tr><td></td><td></td></tr></table></header>
    <table class="fields"><colgroup><col style="width:22mm"><col><col style="width:22mm"><col></colgroup><tbody>
    <tr><th>부 서</th><td colspan="3">${esc(v.team)}</td></tr>
    <tr><th>직 위</th><td>${esc(v.position)}</td><th>성 명</th><td>${esc(v.name)}</td></tr>
    <tr><th>연 차</th><td colspan="3">${esc(v.kind)}　( ${esc(v.days)} 개 사용 )</td></tr>
    <tr><th>기 간</th><td colspan="3">${date(v.start)} ~ ${date(v.end)}<br>(총 ${esc(v.total || '　')} 개 중 ${esc(v.used || '　')} 개 사용　${esc(v.left || '　')} 개 남음)</td></tr>
    <tr class="reason"><th>사 유</th><td colspan="3">${esc(v.reason)}</td></tr>
    <tr class="delegate"><th>연차중<br>대리업무</th><td colspan="3">${esc(v.delegate)}</td></tr></tbody></table>
    <section class="tail"><p>상기인은 위와 같은 사유로 연차를 사용합니다.</p><p>${date(v.applied)}</p><p class="signature">위 신청인 :　${esc(v.name)}　 (서명 또는 날인)</p><h2>아르스킨의원장 귀하</h2></section></main></body></html>`;
  }
  function open({ me = {}, people = [], today, selectedDate } = {}) {
    document.querySelector('.leave-form-dialog')?.close();
    const opener = document.activeElement, dlg = document.createElement('dialog');
    dlg.className = 'leave-form-dialog';dlg.setAttribute('aria-labelledby','lf-title');
    const list = people.length ? people : [me], opt = list.map(p => `<option value="${esc(p.name)}"></option>`).join('');
    dlg.innerHTML = `<header><h2 id="lf-title">연차 신청서 작성</h2><button type="button" class="lf-close" aria-label="신청서 닫기">닫기 ×</button></header><p class="lf-note">입력 내용은 저장·전송되지 않아요. 양식 작성은 연차 등록과 별개이며, 총 연차·누적 사용·잔여는 캘린더와 같은 입사일 기준으로 자동 입력돼요. 누적 사용은 오늘까지이며 미등록 신청분은 포함하지 않아요. 값이 없으면 확인 후 입력해 주세요. 사용 일수는 주말을 포함한 기간으로 제안되므로 실제 사용 일수로 수정해 주세요.</p>
    <div class="lf-layout"><form class="lf-inputs">
    <label>성명<input name="name" list="lf-names" required maxlength="30" value="${esc(me.name)}" autocomplete="off"><datalist id="lf-names">${opt}</datalist></label>
    <label>부서<input name="team" maxlength="30" value="${esc(me.team)}"></label><label>직위<input name="position" maxlength="30" value="${esc(me.position)}"></label>
    <label>종류<select name="kind"><option>연차</option><option>오전 반차</option><option>오후 반차</option></select></label>
    <label>시작일<input type="date" name="start" required value="${esc(selectedDate || today)}"></label>
    <label>종료일<input type="date" name="end" required value="${esc(selectedDate || today)}"></label>
    <label>이번 사용 일수<input type="number" name="days" required min=".5" max="366" step=".5" value="1"></label>
    <label>신청일<input type="date" name="applied" required value="${esc(today)}"></label>
    <label>총 연차<input type="number" name="total" min="0" max="999" step=".5" placeholder="확인 후 입력"></label>
    <label>누적 사용<input type="number" name="used" min="0" max="999" step=".5" placeholder="오늘까지 사용"></label>
    <label>잔여<input type="number" name="left" max="999" step=".5" placeholder="확인 후 입력"></label>
    <label class="lf-wide">사유<textarea name="reason" maxlength="200" rows="2"></textarea></label>
    <label class="lf-wide">연차중 대리업무<textarea name="delegate" maxlength="200" rows="2"></textarea></label>
    <p class="lf-wide lf-error" role="alert"></p><button class="primary lf-wide" type="submit">인쇄</button></form>
    <section class="lf-preview"><h3>인쇄 미리보기</h3><iframe title="연차 신청서 인쇄 미리보기"></iframe></section></div>`;
    document.body.append(dlg);const form=dlg.querySelector('form'), frame=dlg.querySelector('iframe'), error=dlg.querySelector('.lf-error');
    const values = () => Object.fromEntries(new FormData(form));
    const fillPerson = p => {
      form.elements.team.value=p?.team||'';form.elements.position.value=p?.position||'';
      for(const key of ['total','used','left']) form.elements[key].value=p?.balance?.[key] ?? '';
    };
    fillPerson(me);
    frame.addEventListener('load',()=>{form.querySelector('[type=submit]').disabled=false;});
    const update = () => {
      form.querySelector('[type=submit]').disabled=true;
      error.textContent='';form.elements.end.min=form.elements.start.value;
      form.elements.end.setCustomValidity(form.elements.end.value < form.elements.start.value ? '종료일은 시작일 이후로 선택해 주세요.' : '');
      frame.srcdoc=documentHtml(values());
    };
    form.addEventListener('input',e=>{
      if(e.target.name==='name') fillPerson(list.find(p=>p.name===e.target.value || p.label===e.target.value || p.alias===e.target.value));
      if(['start','end','kind'].includes(e.target.name)) {
        const v=values(),span=Math.round((Date.parse(v.end)-Date.parse(v.start))/864e5)+1;
        if(span>0 && span<=366)form.elements.days.value=span*(v.kind==='연차'?1:.5);
      }
      update();
    });
    // 인쇄는 명시적으로 버튼을 누를 때만 실행한다.
    let lastPrint=0;
    form.onsubmit=e=>{e.preventDefault();if(!form.reportValidity() || Date.now()-lastPrint<1000)return;
      if(!frame.contentDocument?.querySelector('.signature')){error.textContent='미리보기를 불러오는 중이에요. 잠시 후 다시 눌러 주세요.';return;}
      lastPrint=Date.now();frame.contentWindow.focus();frame.contentWindow.print();
    };
    dlg.querySelector('.lf-close').onclick=()=>dlg.close();
    dlg.addEventListener('close',()=>{dlg.remove();opener?.isConnected&&opener.focus();},{once:true});
    update();dlg.showModal();form.elements.name.focus();
    return dlg;
  }
  window.LeaveForm={open,documentHtml};
})();
