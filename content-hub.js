(() => {
  let controller, opening;
  window.ContentHub = { open() { if (controller) { controller.refresh(false, true); return; } if (opening) return opening; opening = mount().catch(() => { opening = null; const h = window.document.getElementById('contentHub'); h.textContent = '콘텐츠 화면을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'; }); return opening; }, refresh() { return controller && controller.refresh(true); }, async select(view) { await this.open(); if (controller) controller.select(view); } };
  async function mount() {
    const host = window.document.getElementById('contentHub');
    const response = await fetch('content-hub.html', { cache: 'no-cache' }); if (!response.ok) throw new Error('화면을 불러오지 못했습니다');
    const html = await response.text();
    const root = host.shadowRoot || host.attachShadow({ mode: 'open' }); root.innerHTML = html; window.UiKit?.enhance(root);
    const sheetURL = 'https://docs.google.com/spreadsheets/d/1onONNURdaBteNOeEP4VGANBYLQHlipe451M4rnKqBLo/edit';
    const safeURL = value => { try { const u = new URL(String(value).trim()); return ['https:', 'http:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
    let pending = false, saving = false, cache = null, signature = '';
    async function request(params, post = false) {
      const config = window.CONFIG, u = new URL(config.API_URL);
      const body = { code: localStorage.accessCode || '', who: config.DEFAULT_PERSON, ...params };
      if (post) return window.apiPost(body); // 공통 저장 요청(api-kit.js): 서버가 바쁘면 자동 재시도
      if (window.sbSnap && !request.live && (params.action === 'content' && params.fresh !== '1' || params.action === 'calendar')) { try { return await window.sbSnap(params.action); } catch (e) { console.warn('Supabase 콘텐츠 읽기 실패 → 시트로', e.message); } } // Supabase 사본에서 바로(빠름)
      Object.entries(body).forEach(([k,v]) => u.searchParams.set(k,v));
      const resp = await fetch(u, post ? { method: 'POST', body: JSON.stringify(body) } : {});
      if (!resp.ok) throw new Error('연결 오류 (' + resp.status + ')'); const data = await resp.json(); if (data.error) throw new Error(data.error); return data;
    }
    controller = createController();
    window.rtOn?.(p => { if (/^(content|reels|tag|cards)/.test(p.a || '') && !document.hidden) { request.live = true; Promise.resolve(controller.refresh(false, true)).finally(() => { request.live = false; }); } }); // 다른 사람이 고치면 시트에서 새로 읽음(그때 Supabase 사본도 갱신)
    function createController() {
var CH = {
  hongzz:{name:'@dr.hongzz', short:'홍크크', m:'Hongzz', type:'ig'},
  global:{name:'@dr.hongzz_global', short:'글로벌', m:'Global', type:'ig'},
  figo:{name:'@figo_seoul', short:'Figo', m:'Figo', type:'ig'},
  arskin:{name:'@arskin_hongdae', short:'아르스킨', m:'Arskin', type:'ig'},
  won:{name:'원장 블로그', short:'원개블', m:'원개블', type:'blog'},
  jasa:{name:'병원 블로그', short:'자사블', m:'자사블', type:'blog'},
  tistory:{name:'티스토리(ideas51659)', short:'티스토리', m:'티스토리', type:'blog'}
};
var ORDER = Object.keys(CH);
var posts = [], filter = 'all', view = 'cal', cur, selId = null, mday = null, mweek = true, fullTitle = false;
try { fullTitle = localStorage.calFullTitle === '1'; } catch (e) {}
var $ = function(id){ return root.getElementById(id); };
var num = function(s){ var n = parseInt(String(s||'').replace(/[^\d]/g,''),10); return isNaN(n) ? null : n; };
var fmt = function(n){ return n == null ? '—' : n.toLocaleString('ko-KR'); };
var decodeEnt = function(s){ if (!/&[#\w]+;/.test(s)) return s; var t = window.document.createElement('textarea'); t.innerHTML = s; return t.value; };
var esc = function(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
var key = function(d){ return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); };
var mkey = function(y,m){ return y*12+m; };

function parse(data){
  var out = [];
  ORDER.forEach(function(ch){
    (data[ch]||[]).forEach(function(r){
      if (!safeURL(r[2])) return;
      var p = String(r[0]).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
      if (!p || !r[2]) return;
      var d = new Date(+p[1], +p[2]-1, +p[3]);
      var o = { id: out.length, ch: ch, date: d, title: decodeEnt(String(r[1])).replace(/^\[@[^\]]+\]\s*/,'').trim() || '(제목 없음)', url: safeURL(r[2]) };
      if (CH[ch].type === 'ig') {
        o.likes = num(r[3]); o.views = num(r[4]); o.comments = num(r[5]);
        var c = o.url.match(/instagram\.com\/(?:p|reels?|tv)\/([\w-]+)/); o.code = c && c[1];
        o.kind = /\/reels?\//.test(o.url) ? '릴스' : '피드';
      } else {
        o.kw = String(r[3]||'').split(/[,·]/).map(function(s){return s.trim();}).filter(Boolean);
        o.kind = '블로그';
      }
      out.push(o);
    });
  });
  out.sort(function(a,b){ return a.date-b.date || ORDER.indexOf(a.ch)-ORDER.indexOf(b.ch); });
  out.forEach(function(p,i){ p.id = i; });
  return out;
}

function visible(){ return posts.filter(function(p){ return filter==='all' || (filter==='ig' ? CH[p.ch].type==='ig' : filter==='blog' ? CH[p.ch].type==='blog' : p.ch===filter); }); }
function inMonth(list, y, m){ return list.filter(function(p){ return p.date.getFullYear()===y && p.date.getMonth()===m; }); }

function renderChips(){
  var mine = inMonth(posts, cur.y, cur.m);
  var cnt = function(f){ return mine.filter(function(p){ return f(p); }).length; };
  var media = filter==='all' ? 'all' : CH[filter] ? CH[filter].type : filter;
  var chip = function(f, label, dot, n, on){ return '<button class="chip" data-f="'+f+'" aria-pressed="'+on+'">'+(dot?'<i class="dot" style="background:var(--c-'+dot+')"></i>':'')+esc(label)+' <b>'+n+'</b></button>'; };
  $('chips').innerHTML = '<div class="chip-row" role="group" aria-label="매체">'+[['all','전체'],['ig','인스타그램'],['blog','블로그']].map(function(d){ return chip(d[0], d[1], '', cnt(function(p){ return d[0]==='all' || CH[p.ch].type===d[0]; }), media===d[0]); }).join('')
    + (view==='cal' ? '<button class="chip" data-full aria-pressed="'+fullTitle+'">제목 전체</button>' : '') + '</div><div class="chip-row" role="group" aria-label="계정">'
    + ORDER.filter(function(c){ return media==='all' || CH[c].type===media; }).map(function(c){ return chip(filter===c ? media : c, CH[c].short, c, cnt(function(p){return p.ch===c;}), filter===c); }).join('') + '</div>';
}

// 발행물 검색: 검색어가 있으면 달력 대신 전체 기간(채널 필터 적용) 결과 목록. 최신순
function renderSearch(q){
  var cal = root.querySelector('#calView .cal'), box = $('calResults'), n = $('calQn');
  if (!q) { box.hidden = true; cal.hidden = false; n.textContent = ''; return false; }
  var words = q.toLowerCase().split(/\s+/).filter(Boolean);
  var hits = visible().filter(function(p){ var hay = (p.title + ' ' + (p.kw||[]).join(' ') + ' ' + CH[p.ch].name + ' ' + CH[p.ch].short).toLowerCase(); return words.every(function(w){ return hay.indexOf(w) >= 0; }); })
    .sort(function(a,b){ return b.date - a.date; });
  var mark = function(s){ var h = esc(s); words.forEach(function(w){ h = h.replace(new RegExp(esc(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'), 'gi'), function(x){ return '<mark>'+x+'</mark>'; }); }); return h; };
  box.innerHTML = hits.slice(0, 200).map(function(p){ var d = p.date; return '<button class="r'+(p.id===selId?' sel':'')+'" data-id="'+p.id+'"><time>'+d.getFullYear()+'.'+(d.getMonth()+1)+'.'+d.getDate()+'</time><span><i class="dot" style="background:var(--c-'+p.ch+')"></i> '+esc(CH[p.ch].short)+'</span><span class="t">'+mark(p.title)+((p.kw&&p.kw.length)?' <small>· '+mark(p.kw.join(', '))+'</small>':'')+'</span></button>'; }).join('') || '<div class="none">찾는 발행물이 없어요</div>';
  n.textContent = hits.length ? hits.length + '건' + (hits.length > 200 ? ' (최근 200건 표시)' : '') : '';
  box.hidden = false; cal.hidden = true; return true;
}
// 마우스를 올리거나 초점을 주면: 썸네일(받아 둔 것이 있을 때) · 채널 · 전체 제목
function hoverCard(e) {
  var tip = $('calTip'), it = e.type !== 'mouseout' && e.type !== 'focusout' && e.target.closest('.grid .ck-it');
  var p = it && matchMedia('(hover:hover)').matches && posts[+it.dataset.ckId]; if (!p) { tip.hidden = true; return; }
  var thumb = ''; try { thumb = JSON.parse(localStorage['c:ig']).m[p.code][0].thumb || ''; } catch (x) {}
  it.removeAttribute('title'); it.setAttribute('aria-label', CH[p.ch].name + ' · ' + p.title);
  tip.innerHTML = (thumb ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(thumb) + '">' : '') + '<small>' + esc(CH[p.ch].name) + '</small><b>' + esc(p.title) + '</b>';
  var im = tip.querySelector('img'); if (im) im.onerror = function(){ im.remove(); };
  tip.hidden = false; var r = it.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left)) + 'px';
  tip.style.top = (r.bottom + 6 + tip.offsetHeight < innerHeight ? r.bottom + 6 : r.top - tip.offsetHeight - 6) + 'px';
}
function renderCal(){
  $('calTip').hidden = true;
  root.querySelector('#calTools .nav').hidden = true;
  if (renderSearch($('calQ').value.trim())) return;
  var month = cur.y+'-'+String(cur.m+1).padStart(2,'0'), byDay = {}, K = window.CalKit;
  visible().forEach(function(p){ var k = K.shift(p.date.getFullYear()+'-'+String(p.date.getMonth()+1).padStart(2,'0')+'-'+String(p.date.getDate()).padStart(2,'0'), 0); (byDay[k] = byDay[k] || []).push(p); });
  var items = function(d){ return (byDay[d] || []).map(function(p){ return { id: p.id, text: p.title, color: 'var(--c-'+p.ch+')', cls: p.id===selId ? 'sel' : '', title: CH[p.ch].name+' · '+p.title }; }); };
  var phone = K.narrow(), monthBtn = phone ? '<button type="button" class="ck-today" data-mweek>'+(mweek?'월간':'주간')+'</button>' : '';
  $('grid').classList.toggle('full', fullTitle);
  if (phone) { if (!mday || mday.slice(0,7) !== month) mday = K.today().slice(0,7) === month ? K.today() : month+'-01'; }
  var onNav = function(n){ var d = n ? new Date(cur.y,cur.m+n,1) : new Date(); cur = {y:d.getFullYear(),m:d.getMonth()}; mday = null; render(); };
  var pick = function(d){ mday = d; cur = {y:+d.slice(0,4), m:+d.slice(5,7)-1}; render(); };
  if (phone && mweek) {
    var start = K.sun(mday), week = function(n){ pick(n ? K.shift(mday, n*7) : K.today()); };
    $('grid').innerHTML = K.head({ month: month, sub: '콘텐츠 캘린더', extra: monthBtn }) + K.strip({ start: start, sel: mday, dots: function(d){ return items(d).map(function(x){ return x.color; }); } }) + K.agenda({ start: mday, n: 1, items: items });
    K.bind($('grid'), { onNav: week, onItem: function(id){ showPost(+id); } });
    K.bindStrip($('grid').querySelector('.ck-strip'), { onPick: pick, onSwipe: week });
  } else {
  $('grid').innerHTML = K.head({ month: month, sub: '콘텐츠 캘린더', extra: monthBtn }) + K.grid({ month: month, items: items, label: (cur.m+1)+'월 발행물' });
  K.bind($('grid'), { onNav: onNav, onItem: function(id){ showPost(+id); } });
  }
  var mb = $('grid').querySelector('[data-mweek]'); if (mb) mb.addEventListener('click', function(e){ e.stopPropagation(); mweek = !mweek; render(); });
}

function delta(a,b){
  if (b==null || a==null) return '<span class="delta flat">전월 데이터 없음</span>';
  if (b===0) return '<span class="delta flat">전월 0</span>';
  var r = (a-b)/b*100; var cls = r>0.5?'up':r<-0.5?'down':'flat';
  return '<span class="delta '+cls+'">전월 대비 '+(r>0?'▲ ':r<0?'▼ ':'')+Math.abs(r).toFixed(1)+'%</span>';
}
function igSum(list){
  var v = list.filter(function(p){ return p.views!=null; }), e = v.filter(function(p){ return p.likes!=null && p.comments!=null; });
  var views = v.reduce(function(s,p){return s+p.views;},0);
  var eng = e.reduce(function(s,p){return s+p.likes+p.comments;},0), ev = e.reduce(function(s,p){return s+p.views;},0);
  return { n:list.length, views: v.length?views:null, avg: v.length?Math.round(views/v.length):null, likes:list.reduce(function(s,p){return s+(p.likes||0);},0), comments:list.reduce(function(s,p){return s+(p.comments||0);},0), rate: ev?eng/ev*100:null };
}

function renderAna(){
  var y=cur.y, m=cur.m, pm = new Date(y,m-1,1), vis = visible();
  var now = inMonth(vis,y,m), prev = inMonth(vis,pm.getFullYear(),pm.getMonth());
  var ig = now.filter(function(p){return CH[p.ch].type==='ig';}), igP = prev.filter(function(p){return CH[p.ch].type==='ig';});
  var s = igSum(ig), sp = igSum(igP);
  var kpi = function(label,val,d,unit){ return '<div class="kpi"><span>'+label+'</span><b>'+val+(unit||'')+'</b>'+d+'</div>'; };
  var h = '<div class="kpis">'+
    kpi('총 발행', fmt(now.length), delta(now.length, prev.length), '건')+
    kpi('인스타 조회 합계', fmt(s.views), delta(s.views, sp.views))+
    kpi('인스타 평균 조회', fmt(s.avg), delta(s.avg, sp.avg))+
    kpi('반응률 (좋아요+댓글)/조회', s.rate==null?'—':s.rate.toFixed(2)+'%', sp.rate==null||s.rate==null?'<span class="delta flat">전월 '+(sp.rate==null?'—':sp.rate.toFixed(2)+'%')+'</span>':'<span class="delta '+(s.rate>=sp.rate?'up':'down')+'">전월 '+sp.rate.toFixed(2)+'% → '+(s.rate-sp.rate>=0?'+':'')+(s.rate-sp.rate).toFixed(2)+'%p</span>')+
    '</div>';

  // 계정별 표
  var rows = ORDER.filter(function(c){ return filter==='all'||filter===c||(filter==='ig'&&CH[c].type==='ig')||(filter==='blog'&&CH[c].type==='blog'); }).map(function(c){
    var a = now.filter(function(p){return p.ch===c;}), b = prev.filter(function(p){return p.ch===c;}), isIg = CH[c].type==='ig', t = igSum(a);
    var share = now.length ? (a.length/now.length*100).toFixed(1)+'%' : '—';
    return '<tr><td><span class="acc-cell"><i class="dot" style="background:var(--c-'+c+')"></i>'+esc(CH[c].name)+'</span></td><td>'+a.length+'</td><td>'+b.length+'</td><td>'+delta(a.length,b.length).replace('전월 대비 ','')+'</td><td>'+share+'</td>'+
      (isIg ? '<td>'+fmt(t.views)+'</td><td>'+fmt(t.avg)+'</td><td>'+fmt(t.likes)+'</td><td>'+fmt(t.comments)+'</td><td>'+(t.rate==null?'—':t.rate.toFixed(2)+'%')+'</td>' : '<td>—</td><td>—</td><td>—</td><td>—</td><td>—</td>')+'</tr>';
  }).join('');
  h += '<div class="card"><h3>계정별 성과<small>'+y+'년 '+(m+1)+'월 · 인스타 수치는 시트 기록 시점 누적값</small></h3><div class="tbl"><table><thead><tr><th>계정</th><th>발행</th><th>전월</th><th>증감</th><th>비중</th><th>조회 합계</th><th>평균 조회</th><th>좋아요</th><th>댓글</th><th>반응률</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';

  // 6개월 추이 + TOP5
  var months = []; for (var i=5;i>=0;i--){ var d=new Date(y,m-i,1); months.push([d.getFullYear(), d.getMonth()]); }
  var chs = ORDER.filter(function(c){ return vis.some(function(p){return p.ch===c;}); });
  var stacks = months.map(function(mm){ var l = inMonth(vis,mm[0],mm[1]); return chs.map(function(c){ return l.filter(function(p){return p.ch===c;}).length; }); });
  var max = Math.max(1, Math.max.apply(null, stacks.map(function(s){ return s.reduce(function(a,b){return a+b;},0); })));
  var nice = Math.ceil(max/4)*4, W=760, H=230, L=30, B=24, T=10, bw=(W-L)/6*0.56;
  var svg = '<svg viewBox="0 0 '+W+' '+H+'" width="100%" role="img" aria-label="최근 6개월 채널별 발행 수">';
  for (var g=0; g<=4; g++){ var gv = nice*g/4, gy = H-B-(H-B-T)*g/4; svg += '<line x1="'+L+'" x2="'+W+'" y1="'+gy+'" y2="'+gy+'" stroke="var(--line)"/><text x="'+(L-6)+'" y="'+(gy+4)+'" text-anchor="end">'+gv+'</text>'; }
  stacks.forEach(function(st,i){
    var x = L + (W-L)/6*i + ((W-L)/6-bw)/2, yy = H-B, tot = 0;
    st.forEach(function(v,j){ if(!v) return; var hh=(H-B-T)*v/nice; yy-=hh; tot+=v; svg += '<rect x="'+x+'" y="'+yy+'" width="'+bw+'" height="'+hh+'" fill="var(--c-'+chs[j]+')"><title>'+CH[chs[j]].short+' '+v+'건</title></rect>'; });
    svg += '<text x="'+(x+bw/2)+'" y="'+(yy-4)+'" text-anchor="middle" style="fill:var(--ink);font-weight:600">'+tot+'</text><text x="'+(x+bw/2)+'" y="'+(H-6)+'" text-anchor="middle"'+(i===5?' style="fill:var(--ink);font-weight:600"':'')+'>'+(months[i][1]+1)+'월</text>';
  });
  svg += '</svg><div class="legend">'+chs.map(function(c){return '<span><i class="dot" style="background:var(--c-'+c+')"></i>'+CH[c].short+'</span>';}).join('')+'</div>';

  var top = ig.filter(function(p){return p.views!=null;}).sort(function(a,b){return b.views-a.views;}).slice(0,5);
  var topHtml = top.length ? '<ol class="top">'+top.map(function(p,i){ return '<li><button data-id="'+p.id+'"><span class="r">'+(i+1)+'</span><span class="tt">'+esc(p.title)+'<small>'+esc(CH[p.ch].name)+' · '+(p.date.getMonth()+1)+'/'+p.date.getDate()+' · 좋아요 '+fmt(p.likes)+' · 댓글 '+fmt(p.comments)+'</small></span><span class="v">'+fmt(p.views)+'</span></button></li>'; }).join('')+'</ol>' : '<p class="note">이 달에 조회수가 기록된 인스타 게시물이 없습니다.</p>';
  h += '<div class="row2"><div class="card"><h3>최근 6개월 발행 추이<small>채널별 건수</small></h3>'+svg+'</div><div class="card"><h3>조회수 TOP 5<small>클릭하면 게시물 보기</small></h3>'+topHtml+'</div></div>';

  // 요일 분포 + 블로그 키워드
  var dn = ['월','화','수','목','금','토','일'], dc = [0,0,0,0,0,0,0]; now.forEach(function(p){ dc[(p.date.getDay()+6)%7]++; });
  var dmax = Math.max.apply(null, dc.concat([1]));
  var dayBars = '<div class="bars">'+dn.map(function(n,i){ return '<div class="bar"><span>'+n+'요일</span><i style="width:'+(dc[i]/dmax*100)+'%;'+(dc[i]?'':'background:var(--line);width:4px')+'"></i><em>'+dc[i]+'</em></div>'; }).join('')+'</div>';
  var kw = {}; now.filter(function(p){return p.kw;}).forEach(function(p){ p.kw.forEach(function(k){ kw[k]=(kw[k]||0)+1; }); });
  var kws = Object.keys(kw).sort(function(a,b){return kw[b]-kw[a];}).slice(0,8), kmax = kws.length?kw[kws[0]]:1;
  var kwBars = kws.length ? '<div class="bars">'+kws.map(function(k){ return '<div class="bar"><span>'+esc(k)+'</span><i style="width:'+(kw[k]/kmax*100)+'%;background:var(--c-won)"></i><em>'+kw[k]+'</em></div>'; }).join('')+'</div>' : '<p class="note">이 달 블로그 키워드 기록이 없습니다.</p>';
  h += '<div class="row2"><div class="card"><h3>요일별 발행<small>'+(m+1)+'월</small></h3>'+dayBars+'</div><div class="card"><h3>블로그 키워드<small>'+(m+1)+'월 언급 횟수</small></h3>'+kwBars+'</div></div>';
  h += '<p class="note" style="min-width:0">진행 중인 달은 전월 전체와 비교됩니다. 조회수가 비어 있는 게시물은 평균·반응률 계산에서 제외합니다. 인스타 수치는 시트에 마지막으로 기록된 값입니다.</p>';
  $('anaView').innerHTML = h;
}

function showPost(id){
  var p = posts[id]; if (!p) return; selId = id; mday = window.CalKit.shift(p.date.getFullYear()+'-'+String(p.date.getMonth()+1).padStart(2,'0')+'-'+String(p.date.getDate()).padStart(2,'0'), 0);
  var c = CH[p.ch], d = p.date, wd = '일월화수목금토'[d.getDay()];
  var list = visible(), idx = list.indexOf(p);
  var h = '<div class="p-head"><span class="badge"><i class="dot" style="background:var(--c-'+p.ch+')"></i>'+esc(c.name)+'</span>'+
    '<h2>'+esc(p.title)+'</h2><dl><dt>발행일</dt><dd>'+d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일 ('+wd+')</dd><dt>채널</dt><dd>'+(c.type==='ig'?'인스타그램':p.ch==='tistory'?'티스토리':'네이버 블로그')+'</dd><dt>유형</dt><dd>'+p.kind+'</dd></dl>';
  if (c.type==='ig') {
    var rate = p.views && p.likes!=null ? ((p.likes+(p.comments||0))/p.views*100).toFixed(2)+'%' : '—';
    h += '<div class="stats"><div class="stat"><span>조회</span><b>'+fmt(p.views)+'</b></div><div class="stat"><span>좋아요</span><b>'+fmt(p.likes)+'</b></div><div class="stat"><span>댓글</span><b>'+fmt(p.comments)+'</b></div><div class="stat"><span>반응률</span><b>'+rate+'</b></div></div>';
  }
  h += '</div><div class="p-body">';
  if (c.type==='ig' && p.code) h += '<div class="preview-placeholder"><div>릴스는 원본에서 바로 열 수 있어요.</div><button data-preview="'+esc(p.code)+'">여기서 미리보기 불러오기</button></div><a class="open" href="'+esc(p.url)+'" target="_blank" rel="noopener">인스타그램에서 열기 ↗</a>';
  else h += '<div class="blogcard"><p>'+esc(p.title)+'</p>'+(p.kw&&p.kw.length?'키워드<div class="kw">'+p.kw.map(function(k){return '<span>'+esc(k)+'</span>';}).join('')+'</div>':'키워드 미입력')+'</div><a class="open" href="'+esc(p.url)+'" target="_blank" rel="noopener">' + (p.kind === '발행 일정' ? '원본 시트에서 보기 ↗' : c.type === 'ig' ? '인스타그램에서 열기 ↗' : '블로그 글 열기 ↗') + '</a>';
  if ((p.ch === 'jasa' || p.ch === 'tistory') && p.kind !== '발행 일정' && /^https?:/.test(p.url||'')) h += '<button class="copy-blog" data-copy="'+p.id+'">📋 복사하기 <small>날짜·키워드·제목·링크·해시태그</small></button>';
  h += '<div class="pn"><button data-id="'+(idx>0?list[idx-1].id:'')+'"'+(idx>0?'':' disabled')+'>← 이전 게시물</button><button data-id="'+(idx<list.length-1?list[idx+1].id:'')+'"'+(idx<list.length-1?'':' disabled')+'>다음 게시물 →</button></div></div>';
  $('panel').innerHTML = h;
  if (p.date.getFullYear()!==cur.y || p.date.getMonth()!==cur.m) { cur = {y:p.date.getFullYear(), m:p.date.getMonth()}; }
  if (view!=='cal') setView('cal'); else render();
  if (window.innerWidth <= 1100) $('panel').scrollIntoView({behavior:'smooth', block:'start'});
}

// ── 영상 기획 (시트 J:P 열) ──
var planSel = (function(){ try { return new Set(JSON.parse(localStorage.planSel || '[]')); } catch (e) { return new Set(); } })(); // 노션식: 체크한 상태만 보기, 비면 전체
var plan = [], planFilter = 'all', live = false, adding = false, planSort = { k: '', dir: '' };
var PST = { wait:'촬영 대기', shot:'촬영 완료', up:'업로드 완료', rej:'기각' };
function pstat(v){ return v[1].trim()==='기각' || v[3].trim()==='기각' ? 'rej' : v[4].trim() ? 'up' : v[3].trim()==='⭕' ? 'shot' : 'wait'; }
// 시트 표기 "2026. 11. 5" ↔ 날짜 입력칸 "2026-11-05"
function toISO(s){ var p = String(s).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return p ? p[1]+'-'+('0'+p[2]).slice(-2)+'-'+('0'+p[3]).slice(-2) : ''; }
function fromISO(s){ var p = String(s).split('-'); return p.length===3 ? p[0]+'. '+(+p[1])+'. '+(+p[2]) : ''; }
function opt(list, val){ if (val && list.indexOf(val)<0) list = list.concat([val]); return list.map(function(o){ return '<option'+(o===val?' selected':'')+' value="'+esc(o)+'">'+(o||'—')+'</option>'; }).join(''); }
function urlCell(i, val){
  var v = String(val||'').trim(), m = v.match(/instagram\.com\/(?:p|reels?|tv)\/([\w-]+)/), hit = m && posts.filter(function(p){ return p.code===m[1]; })[0];
  return '<div class="urlcell"><input class="url" type="url" inputmode="url" aria-label="영상 기획 링크" data-k="'+i+'" value="'+esc(v)+'" placeholder="링크"'+(live?'':' disabled')+'>'+
    (/^https?:/.test(v) ? '<a href="'+esc(v)+'" target="_blank" rel="noopener" title="새 탭에서 열기">↗</a>' : '')+
    (hit ? '<a href="#" data-id="'+hit.id+'" title="캘린더에서 보기">▣</a>' : '')+'</div>';
}
function planRow(r){
  var v = r.v, dis = live ? '' : ' disabled', s = r.row ? pstat(v) : 'wait';
  return '<tr data-row="'+(r.row||'')+'"'+(r.row?'':' class="new"')+'><td><span class="st '+s+'">'+(r.row?PST[s]:'새 항목')+'</span></td>'+
    '<td><select class="sm" aria-label="영상 타겟팅" data-k="0"'+dis+'>'+opt(['','국내','영어'], v[0].trim())+'</select></td>'+
    '<td><select class="sm" aria-label="영상 기획 방식" data-k="1"'+dis+'>'+opt(['','숙제','내부촬영','기각'], v[1].trim())+'</select></td>'+
    '<td><input class="idea" aria-label="영상 아이디어" data-k="2" value="'+esc(v[2])+'" placeholder="영상 아이디어"'+dis+'></td>'+
    '<td><select class="sm" aria-label="촬영 상태" data-k="3"'+dis+'>'+opt(['','⭕','기각'], v[3].trim())+'</select></td>'+
    '<td><input class="dt" aria-label="업로드일" type="date" data-k="4" value="'+toISO(v[4])+'"'+dis+'></td>'+
    '<td>'+urlCell(5, v[5])+'</td><td>'+urlCell(6, v[6])+'</td>'+
    '<td>'+(live ? '<button class="btn save" disabled>'+(r.row?'저장':'추가')+'</button>'+(r.row ? '<button class="row-del" data-del="'+r.row+'" title="삭제 (휴지통에 14일 보관)" aria-label="삭제">🗑</button>' : '') : '')+'</td></tr>';
}
function renderPlan(){
  var cnt = {all:plan.length, wait:0, shot:0, up:0, rej:0}; plan.forEach(function(r){ cnt[pstat(r.v)]++; });
  $('planChips').innerHTML = [['all','전체'],['wait',PST.wait],['shot',PST.shot],['up',PST.up],['rej',PST.rej]].map(function(d){
    var on = d[0]==='all' ? !planSel.size : planSel.has(d[0]);
    return '<button class="chip'+(d[0]==='all'?'':' chk')+'" data-pf="'+d[0]+'" aria-pressed="'+on+'">'+(d[0]==='all'?'':'<i class="box" aria-hidden="true">'+(on?'✓':'')+'</i>')+d[1]+' <b>'+cnt[d[0]]+'</b></button>'; }).join('');
  // 필터: 상태 칩 + 타겟팅 + 방식 + 검색어, 정렬: 머리글 클릭
  (function(){ var sel = $('pfType'), have = {}; Array.prototype.forEach.call(sel.options, function(o){ have[o.value] = 1; }); // 시트에 새 방식 값이 생기면 필터에도 자동으로
    plan.forEach(function(r){ var v = String(r.v[1]).trim(); if (v && !have[v]) { have[v] = 1; var o = window.document.createElement('option'); o.textContent = v; sel.insertBefore(o, sel.querySelector('option[value="-"]')); } }); })();
  var ft = $('pfTarget').value, fy = $('pfType').value, q = $('pfQ').value.trim().toLowerCase();
  var match = function(val, f){ val = String(val).trim(); return !f || (f === '-' ? !val : val === f); };
  var rows = plan.filter(function(r){ return (!planSel.size || planSel.has(pstat(r.v))) && match(r.v[0], ft) && match(r.v[1], fy) && (!q || r.v.join(' ').toLowerCase().indexOf(q) >= 0); });
  if (planSort.k) {
    var ORD = { wait:0, shot:1, up:2, rej:3 }, key = function(r){ return planSort.k === 'st' ? ORD[pstat(r.v)] : planSort.k === '4' ? toISO(r.v[4]) || '9999' : String(r.v[+planSort.k]).trim() || '\uffff'; };
    rows = rows.slice().sort(function(a, b){ var x = key(a), y = key(b), c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'ko'); return planSort.dir === 'desc' ? -c : c; });
  }
  root.querySelectorAll('.th-sort').forEach(function(b){ if (b.dataset.sort === planSort.k) b.dataset.dir = planSort.dir; else delete b.dataset.dir; });
  $('planBody').innerHTML = (adding ? planRow({row:null, v:['','','','','','','']}) : '') + rows.map(planRow).join('');
  $('planAdd').disabled = !live || adding;
  $('planNote').textContent = live ? '내용을 수정한 뒤 저장을 누르면 팀원에게도 반영됩니다.' : '영상 기획 연결을 기다리고 있어요. 원본 시트에서 확인할 수 있습니다.';
}
function rowVals(tr){ var v = []; tr.querySelectorAll('[data-k]').forEach(function(el){ v[+el.dataset.k] = el.dataset.k==='4' ? fromISO(el.value) : el.value; }); return v; }
function toast(msg, err){ var t = $('toast'); t.textContent = msg; t.className = 'toast'+(err?' err':''); t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function(){ t.hidden = true; }, err?6000:2500); }
$('planBody').addEventListener('input', function(e){ var tr = e.target.closest('tr'); if (!tr) return; tr.classList.add('dirty'); var b = tr.querySelector('.save'); if (b) b.disabled = false; });
$('planBody').addEventListener('click', async function(e){
  var b = e.target.closest('.save'); if (!b) return;
  var tr = b.closest('tr'), row = +tr.dataset.row, after = rowVals(tr);
  var orig = plan.filter(function(r){ return r.row===row; })[0];
  if (saving) return; saving = true;
  b.disabled = true; b.textContent = '저장 중…';
  var done = function(p){
    saving = false; plan = p; keep(lastData); adding = adding && !!row;
    cache = null;
    var others = [].filter.call($('planBody').querySelectorAll('tr.dirty'), function(x){ return x!==tr; }).length;
    // 다른 행을 고치는 중이면 화면 전체를 다시 그리지 않아 입력 중인 내용이 지워지지 않게 함
    // shortcut: 새 행을 추가할 땐 전체를 다시 그려서, 동시에 고치던 다른 행 입력은 사라짐. 자주 겹치면 행 단위 갱신으로 바꾸기
    if (others) { if (row) { const saved = plan.find(x => x.row === row); tr.outerHTML = planRow(saved); } else { tr.remove(); adding = false; $('planAdd').disabled = false; } } else renderPlan();
    toast(row ? '저장했어요' : '추가했어요');
  };
  var fail = function(err){ saving = false; b.disabled = false; b.textContent = row ? '저장' : '추가'; toast(err.message || String(err), true); };
  request(row ? { action: 'contentPlanSave', row: row, before: orig.v, after: after } : { action: 'contentPlanAdd', values: after }, true).then(function(data){ if (!Array.isArray(data.plan)) throw new Error('저장 결과를 확인하지 못했습니다. 새로고침해 주세요.'); done(data.plan); }).catch(fail);
});
// 정렬·필터
root.querySelectorAll('.th-sort').forEach(function(b){ b.onclick = function(){ var k = b.dataset.sort; planSort = planSort.k !== k ? { k: k, dir: 'asc' } : planSort.dir === 'asc' ? { k: k, dir: 'desc' } : { k: '', dir: '' }; renderPlan(); }; });
$('calQ').oninput = function(){ if (view === 'cal') renderCal(); };
['pfTarget','pfType'].forEach(function(id){ $(id).onchange = renderPlan; }); $('pfQ').oninput = renderPlan;
$('pfReset').onclick = function(){ $('pfTarget').value = ''; $('pfType').value = ''; $('pfQ').value = ''; planFilter = 'all'; planSel.clear(); try { localStorage.planSel = '[]'; } catch (er) {} planSort = { k: '', dir: '' }; renderPlan(); };
// 삭제 → 휴지통
$('planBody').addEventListener('click', function(e){
  var d = e.target.closest('[data-del]'); if (!d || saving) return;
  var row = +d.dataset.del, orig = plan.filter(function(r){ return r.row===row; })[0]; if (!orig) return;
  if (!(await (window.ask ? window.ask('휴지통에 14일 보관돼요.', { title: '"'+(orig.v[2] || '이 항목')+'"을(를) 삭제할까요?', ok: '삭제', danger: true }) : Promise.resolve(confirm('삭제할까요?'))))) return;
  saving = true;
  request({ action: 'contentPlanDelete', row: row, before: orig.v }, true).then(function(data){ saving = false; plan = data.plan; cache = null; keep(lastData); renderPlan(); toast('삭제했어요 (휴지통에서 복원 가능)'); }).catch(function(err){ saving = false; toast(err.message, true); });
});
$('planTrash').onclick = function(){
  var dlg = window.document.createElement('dialog'); dlg.className = 'plan-dlg';
  dlg.innerHTML = '<h3>영상 기획 휴지통</h3><p class="note">지운 기획은 14일 동안 보관됩니다.</p><div class="trash-list">불러오는 중…</div><div class="bulk-acts"><button class="btn" data-x>닫기</button><button class="btn primary" data-r disabled>복원</button></div>';
  root.appendChild(dlg); dlg.showModal(); dlg.onclose = function(){ dlg.remove(); };
  dlg.querySelector('[data-x]').onclick = function(){ dlg.close(); };
  var list = dlg.querySelector('.trash-list'), btn = dlg.querySelector('[data-r]'), items = [];
  request({ action: 'trash', who: '영상기획' }).then(function(j){
    items = (j.rows || []).filter(function(r){ return r.who === '영상기획'; }).sort(function(a, b){ return b.deletedAt.localeCompare(a.deletedAt); });
    list.innerHTML = items.length ? items.map(function(r, i){ return '<label><input type="checkbox" data-i="'+i+'"><span><b>'+esc(r.text || '(제목 없음)')+'</b><br><small class="note">'+new Date(r.deletedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short',hourCycle:'h23'})+' 삭제</small></span></label>'; }).join('') : '<p class="note">비어 있습니다.</p>';
  }).catch(function(err){ list.textContent = err.message; });
  list.onchange = function(){ btn.disabled = !list.querySelector(':checked'); };
  btn.onclick = function(){
    var keys = [].map.call(list.querySelectorAll(':checked'), function(c){ var r = items[c.dataset.i]; return r.deletedAt + '|' + r.id; });
    btn.disabled = true;
    request({ action: 'trashRestore', keys: keys }, true).then(function(j){ toast(j.restored + '개 복원했어요'); dlg.close(); return request({ action: 'content', fresh: '1' }); }).then(function(data){ if (data && Array.isArray(data.plan)) { plan = data.plan; renderPlan(); } }).catch(function(err){ toast(err.message, true); btn.disabled = false; });
  };
};
// 여러 개 붙여넣기: 줄마다 1개, 탭으로 나뉜 칸은 시트 열 순서(타겟팅·방식·제목·촬영·업로드일·레퍼런스·업로드 영상)
function bulkRows(){
  return $('bkText').value.split(/\r?\n/).map(function(l){ return l.replace(/\s+$/,''); }).filter(function(l){ return l.trim(); }).map(function(l){
    var c = l.split('\t');
    if (c.length === 1) return [$('bkTarget').value, $('bkType').value, l.trim().replace(/^\s*(?:\d+[.)]|[-•·*])\s*/, ''), '', '', '', ''];
    while (c.length < 7) c.push(''); return c.slice(0, 7).map(function(x){ return x.trim(); });
  });
}
$('planBulk').onclick = function(){ var b = $('bulkBox'); b.hidden = !b.hidden; if (!b.hidden) $('bkText').focus(); };
$('bkCancel').onclick = function(){ $('bkText').value = ''; $('bkCount').textContent = ''; $('bulkBox').hidden = true; };
$('bkText').oninput = function(){ var n = bulkRows().length; $('bkCount').textContent = n ? n + '개 추가 예정' : ''; };
$('bkAdd').onclick = function(){
  var rows = bulkRows(); if (!rows.length) return toast('추가할 내용을 입력해 주세요.', true);
  if (saving) return; saving = true; $('bkAdd').disabled = true;
  request({ action: 'contentPlanAddMany', rows: rows }, true).then(function(data){ saving = false; $('bkAdd').disabled = false; plan = data.plan; cache = null; keep(lastData); $('bkText').value = ''; $('bkCount').textContent = ''; $('bulkBox').hidden = true; renderPlan(); toast(rows.length + '개 추가했어요'); })
    .catch(function(err){ saving = false; $('bkAdd').disabled = false; toast(err.message, true); });
};
$('planAdd').onclick = function(){ if (root.querySelector('tr.dirty')) return toast('수정 중인 행을 먼저 저장해 주세요.', true); adding = true; planFilter = 'all'; renderPlan(); var f = $('planBody').querySelector('.idea'); if (f) f.focus(); };

// 자사블·티스토리 복사 양식: "26. 11. 25 홍대 피부과 써마지" / 제목 / 링크 / 하단 해시태그(자사블은 블로그에서 읽고, 티스토리는 시트 키워드)
function copyBlog(p, btn){
  if (!p) return; var d = p.date, head = String(d.getFullYear()).slice(2)+'. '+(d.getMonth()+1)+'. '+d.getDate();
  // 티스토리 키워드 = RSS 분류(「시술 케이스 (KOR)」 등) + 태그: 분류는 빼고, 머리말에는 병원 이름이 아닌 첫 태그
  var kw = (p.kw || []).filter(function(k){ return !/\((KOR|ENG)\)$/.test(k); });
  var key = p.ch === 'tistory' ? kw.filter(function(k){ return !/arskin|아르스킨|피부과|dermat|clinic|^홍대/i.test(k); })[0] : kw[0];
  var topic = p.title.split(/[,，]/)[0].trim(); if (topic === p.title.trim() && key) topic = '홍대 피부과 ' + key;
  var done = function(tags){
    var text = head+' '+topic+'\n\n'+p.title.trim()+'\n\n'+p.url+(tags.length ? '\n\n'+tags.map(function(t){ return '#'+t; }).join(' ') : '');
    var ok = function(){ toast(tags.length ? '복사했어요 (해시태그 '+tags.length+'개 포함)' : p.ch === 'tistory' ? '복사했어요. 글에 태그가 없어 해시태그는 빠졌어요.' : '복사했어요. 해시태그는 블로그에서 못 읽어 빠졌어요.'); btn.disabled = false; };
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(ok).catch(function(){ var ta = window.document.createElement('textarea'); ta.value = text; root.append(ta); ta.select(); try { window.document.execCommand('copy'); ok(); } catch (er) { toast('복사하지 못했어요', true); btn.disabled = false; } ta.remove(); });
  };
  btn.disabled = true;
  if (p.ch === 'tistory') return done(kw.map(function(t){ return t.replace(/^#|\s+/g, ''); })); // 서버에 묻지 않는다
  if (copyBlog.cache[p.url]) return done(copyBlog.cache[p.url]);
  request({ action: 'blogTags', url: p.url }).then(function(j){ copyBlog.cache[p.url] = j.tags || []; done(copyBlog.cache[p.url]); }).catch(function(){ done([]); });
}
copyBlog.cache = {};
function setView(v){ if (!['cal','ana','plan'].includes(v) || $('v-'+v).disabled) return; if (view === 'plan' && (adding || root.querySelector('tr.dirty'))) { toast('수정 중인 영상 기획을 먼저 저장해 주세요.', true); return; } view = v; ['cal','ana','plan'].forEach(function(k){ $('v-'+k).setAttribute('aria-pressed', v===k); $(k+'View').hidden = v!==k; }); $('calTools').hidden = v==='plan'; render(); syncNavigation(); }
function render(){ if (view==='plan') return renderPlan(); root.querySelector('#calTools .nav').hidden = view==='cal'; $('month').textContent = cur.y+'.'+String(cur.m+1).padStart(2,'0'); renderChips(); if (view==='cal') renderCal(); else renderAna(); }

['mouseover', 'mouseout', 'focusin', 'focusout'].forEach(function(t){ root.addEventListener(t, hoverCard); });
root.addEventListener('click', function(e){
  var cp = e.target.closest('[data-copy]'); if (cp) { e.preventDefault(); return copyBlog(posts[+cp.dataset.copy], cp); }
  const preview = e.target.closest('[data-preview]'); if (preview) { const code = encodeURIComponent(preview.dataset.preview), frame = window.UiKit.igView('https://www.instagram.com/p/' + code + '/', 'https://www.instagram.com/p/' + code + '/embed/captioned/'); frame.classList.add('embed'); preview.parentElement.replaceWith(frame); return; }
  var t = e.target.closest('[data-id]'); if (t && t.dataset.id!=='') { e.preventDefault(); return showPost(+t.dataset.id); }
  var pf = e.target.closest('[data-pf]'); if (pf) { var k = pf.dataset.pf; if (k === 'all') planSel.clear(); else if (planSel.has(k)) planSel.delete(k); else planSel.add(k); try { localStorage.planSel = JSON.stringify([...planSel]); } catch (er) {} return renderPlan(); }
  if (e.target.closest('[data-full]')) { fullTitle = !fullTitle; try { localStorage.calFullTitle = fullTitle ? '1' : '0'; } catch (x) {} render(); }
  var f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; render(); }
});
$('prev').onclick = function(){ var d=new Date(cur.y,cur.m-1,1); cur={y:d.getFullYear(),m:d.getMonth()}; render(); };
$('next').onclick = function(){ var d=new Date(cur.y,cur.m+1,1); cur={y:d.getFullYear(),m:d.getMonth()}; render(); };
$('today').onclick = function(){ var d=new Date(); cur={y:d.getFullYear(),m:d.getMonth()}; render(); };
$('v-cal').onclick = function(){ setView('cal'); };
$('v-ana').onclick = function(){ setView('ana'); };
$('v-plan').onclick = function(){ setView('plan'); };
root.addEventListener('keydown', function(e){ if (view==='plan' || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.key==='ArrowLeft') $('prev').click(); if (e.key==='ArrowRight') $('next').click(); });

// 빠르게 열기: 마지막으로 받은 콘텐츠를 브라우저에 두고 먼저 그린 뒤, 서버 응답이 오면 바뀐 것만 다시 그린다
function keep(data){ try { if (data) { data.plan = plan; localStorage['c:content'] = JSON.stringify(data); } } catch (e) {} }
var lastData = null;
function init(data){
  lastData = data; posts = parse(data); plan = data.plan || []; $('updated').textContent = '· 업데이트 '+(data.updated||'');
  if (!cur) { var d = new Date(); cur = {y:d.getFullYear(), m:d.getMonth()}; }
  render();
  if (!posts.length) {
    $('panel').innerHTML = '<div class="empty"><p>아직 표시할 게시물이 없습니다.</p><button type="button" class="content-empty-reload">다시 불러오기</button></div>';
    $('panel').querySelector('button').onclick = () => refresh(true);
  } else if ($('panel').querySelector('.content-empty-reload')) {
    $('panel').innerHTML = '<div class="empty">캘린더에서 게시물을 선택하면 내용이 표시됩니다.</div>';
  }
}
async function refresh(force = false, background = false) {
  if (pending || saving) return;
  if (adding || root.querySelector('tr.dirty')) { if (!background) toast('수정 중인 영상 기획을 먼저 저장해 주세요.', true); return; }
  if (!force && cache && Date.now() - cache.time < 30000) return;
  pending = true; $('contentRefresh').disabled = true; $('syncState').textContent = force && !background ? '인스타그램·블로그에서 가져오는 중…' : '불러오는 중…';
  try {
    const data = await request({ action: 'content', fresh: force && !background ? '1' : '0' });
    if (!Array.isArray(data.hongzz) || !Array.isArray(data.plan)) throw new Error('콘텐츠 연결 준비 중');
    const changed = JSON.stringify({ ...data, updated: '' }) !== signature;
    signature = JSON.stringify({ ...data, updated: '' });
    cache = { time: Date.now() }; live = true;
    $('v-ana').disabled = false; $('v-plan').disabled = false; syncNavigation();
    if (changed || !posts.length) init(data); keep(data);
    const sync = data.instagram;
    const warn = sync && (!sync.configured || (sync.accounts || []).some(a => !a.ok));
    const bad = warn && sync.configured ? sync.accounts.filter(a => !a.ok).map(a => a.account).join(', ') : ''; // 긴 계정 목록은 눌러서/올려서 보기
    $('syncState').textContent = sync && !sync.configured ? 'Instagram 연결 설정 필요' : warn ? 'Instagram 연결 확인 ⓘ' : '방금 동기화 · 60초마다 자동 확인';
    $('syncState').title = warn ? (bad ? '확인 필요: ' + bad + ' · ' : '') + '시트 기록 표시 중' : '';
    $('syncState').onclick = warn ? () => toast($('syncState').title) : null; $('syncState').tabIndex = warn ? 0 : -1; $('syncState').onkeydown = e => { if (warn && e.key === 'Enter') $('syncState').click(); };
    $('syncState').classList.toggle('warn', !!warn); // 경고는 눈에 띄게
    if (data.blog && !background) { const b = data.blog, igNew = (sync && sync.accounts || []).reduce((n, a) => n + (a.added || 0), 0), ig = !sync || !sync.configured ? '' : sync.busy ? '인스타는 다른 새로고침이 가져오는 중 · ' : warn ? '인스타 일부 계정 연결 확인 필요 · ' : igNew ? `인스타 새 글 ${igNew}개와 최신 수치 반영 · ` : '인스타 최신 수치 반영 · '; toast(ig + (b.busy ? '다른 새로고침이 블로그를 가져오는 중이에요' : b.errors && b.errors.length ? '블로그 일부를 못 가져왔어요: ' + b.errors.join(', ') : b.added ? `블로그 새 글 ${b.added}개를 시트에 가져왔어요` : '블로그 새 글이 없어요'), !!(warn || b.errors && b.errors.length)); }
  } catch (err) {
    if (!cache) {
      try {
        const data = await request({ action: 'calendar' });
        if (!Array.isArray(data.grid)) throw new Error('캘린더 데이터를 불러오지 못했습니다.');
        calendarFallback(data.grid); live = false;
        $('v-ana').disabled = true; $('v-plan').disabled = true; if (view !== 'cal') setView('cal'); syncNavigation();
        $('updated').textContent = '· 콘텐츠 캘린더 연결됨';
        $('syncState').textContent = '계정 데이터 연결 오류 · 캘린더만 표시 중';
        render();
      } catch (fallbackError) { $('syncState').textContent = '연결 실패 · 새로고침을 눌러 다시 시도하세요'; }
    } else { $('syncState').textContent = '동기화 실패 · 마지막 확인 내용을 표시 중'; if (!background) toast('새로고침 실패: ' + err.message, true); }
  } finally { pending = false; $('contentRefresh').disabled = false; $('pullIndicator').classList.remove('visible'); }
}
function calendarFallback(grid) {
  const title = String((grid[2] || [])[1] || ''), month = parseInt(title, 10) || new Date().getMonth() + 1;
  const year = new Date().getFullYear(); cur = cur || { y: year, m: month - 1 };
  let days = null; posts = [];
  for (const row of grid) {
    const cells = row.slice(1, 8).map(x => String(x || ''));
    if (cells.some(x => /^\d{1,2}$/.test(x.trim())) && cells.every(x => !x.trim() || /^\d{1,2}$/.test(x.trim()))) { days = cells; continue; }
    if (!days) continue;
    cells.forEach((cell, i) => { if (!days[i]) return; cell.split('\n').filter(x => x.trim()).forEach(text => {
      const ch = /원개블/.test(text) ? 'won' : /자사블/.test(text) ? 'jasa' : /티스토리/.test(text) ? 'tistory' : /global/.test(text) ? 'global' : /figo/i.test(text) ? 'figo' : /arskin/.test(text) ? 'arskin' : 'hongzz';
      posts.push({ id: posts.length, ch, date: new Date(year, month - 1, +days[i]), title: text, url: sheetURL, kind: '발행 일정', likes: null, views: null, comments: null, kw: [], code: null });
    }); });
  }
}
$('contentRefresh').onclick = () => refresh(true);
// 당겨서 새로고침은 gestures.js 가 모든 화면에 공통으로 처리
window.addEventListener('focus', () => { if (!host.closest('.hidden')) refresh(false, true); });
window.document.addEventListener('visibilitychange', () => { if (!window.document.hidden && !host.closest('.hidden')) refresh(false, true); });
setInterval(() => { if (!window.document.hidden && !host.closest('.hidden')) refresh(true, true); }, 60000);
try { const saved = JSON.parse(localStorage['c:content'] || 'null'); if (saved && Array.isArray(saved.hongzz) && Array.isArray(saved.plan)) { signature = JSON.stringify({ ...saved, updated: '' }); cache = { time: 0 }; live = true; $('v-ana').disabled = false; $('v-plan').disabled = false; init(saved); $('syncState').textContent = '지난 내용 표시 중 · 새로 받는 중…'; } } catch (e) {}
refresh(true, true); // 처음 열 때는 시트만 읽는다(블로그·Instagram 수집은 새로고침 버튼을 누를 때만 → 빨리 열림)
function syncNavigation() { window.dispatchEvent(new CustomEvent('content-navigation', { detail: { view, available: ! $('v-ana').disabled } })); }
syncNavigation();
return { refresh, select: setView };

    }
  }
})();
